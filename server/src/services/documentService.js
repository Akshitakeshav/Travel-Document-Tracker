import Document from '../models/Document.js';
import Trip from '../models/Trip.js';
import ApiError from '../utils/ApiError.js';
import { sameCalendarDay, startOfUTCDate } from '../utils/dates.js';
import { serializeDocument } from '../utils/serializers.js';
import { encryptText } from './encryptionService.js';
import {
  deleteEncryptedFile,
  downloadEncryptedFile,
  uploadEncryptedFile,
} from './fileService.js';
import { normalizeUploadedFile } from '../middleware/upload.js';

function dateOrThrow(value, label) {
  const parsed = startOfUTCDate(value);
  if (!parsed) {
    throw new ApiError(422, `${label} is not a valid date.`, [
      { field: label.toLowerCase().replace(/\s+/g, ''), message: 'Use a valid date in YYYY-MM-DD format.' },
    ]);
  }
  return parsed;
}

function ensureDateOrder(issueDate, expiryDate, entryDate) {
  if (expiryDate.getTime() < issueDate.getTime()) {
    throw new ApiError(422, 'Expiry date must be on or after the issue date.', [
      { field: 'expiryDate', message: 'Expiry date must be on or after the issue date.' },
    ]);
  }
  if (entryDate && entryDate.getTime() > expiryDate.getTime()) {
    throw new ApiError(422, 'Entry date cannot be after the visa expiry date.', [
      { field: 'entryDate', message: 'Entry date cannot be after the visa expiry date.' },
    ]);
  }
}

async function getOwnedDocument(userId, documentId) {
  const document = await Document.findOne({ _id: documentId, user: userId });
  if (!document) throw new ApiError(404, 'Document not found.');
  return document;
}

export async function listDocuments(userId, { type, status } = {}, now = new Date()) {
  const query = { user: userId };
  if (type) query.type = type;

  const documents = await Document.find(query).sort({ expiryDate: 1, createdAt: -1 });
  let result = documents.map((document) => serializeDocument(document, now));
  if (status) result = result.filter((item) => item.status === status);
  return result;
}

export async function getDocumentForUser(userId, documentId, now = new Date()) {
  const document = await getOwnedDocument(userId, documentId);
  return serializeDocument(document, now);
}

export async function createDocument({ userId, data, file, now = new Date() }) {
  const type = data.type;
  const issueDate = dateOrThrow(data.issueDate, 'Issue date');
  const expiryDate = dateOrThrow(data.expiryDate, 'Expiry date');

  let entryDate = null;
  let permittedStayDays = null;
  if (type === 'visa') {
    entryDate = data.entryDate ? dateOrThrow(data.entryDate, 'Entry date') : null;
    permittedStayDays = data.permittedStayDays ?? null;
  }
  ensureDateOrder(issueDate, expiryDate, entryDate);

  const normalizedFile = normalizeUploadedFile(file);
  const documentNumber = data.documentNumber.trim();

  const document = await Document.create({
    user: userId,
    type,
    title: data.title,
    documentNumberEncrypted: encryptText(documentNumber),
    documentNumberLast4: documentNumber.slice(-4).toUpperCase(),
    country: data.country || '',
    issueDate,
    expiryDate,
    entryDate,
    permittedStayDays,
    notes: data.notes || '',
    renewalLog: [],
    file: null,
  });

  let uploadedFileId = null;
  try {
    if (normalizedFile) {
      const metadata = await uploadEncryptedFile({
        buffer: normalizedFile.buffer,
        originalName: normalizedFile.originalName,
        contentType: normalizedFile.contentType,
        userId,
        documentId: document._id,
      });
      uploadedFileId = metadata.fileId;
      document.file = metadata;
      await document.save();
    }
  } catch (error) {
    if (uploadedFileId) await deleteEncryptedFile(uploadedFileId).catch(() => {});
    await Document.deleteOne({ _id: document._id });
    throw error;
  }

  return serializeDocument(document, now);
}

export async function updateDocument({ userId, documentId, data, file, now = new Date() }) {
  const document = await getOwnedDocument(userId, documentId);
  const normalizedFile = normalizeUploadedFile(file);

  const previousType = document.type;
  const previousExpiry = startOfUTCDate(document.expiryDate);
  const previousEntry = document.entryDate ? startOfUTCDate(document.entryDate) : null;

  const nextType = data.type ?? previousType;
  const issueDate = data.issueDate !== undefined ? dateOrThrow(data.issueDate, 'Issue date') : startOfUTCDate(document.issueDate);
  const expiryDate = data.expiryDate !== undefined ? dateOrThrow(data.expiryDate, 'Expiry date') : previousExpiry;

  let entryDate = document.entryDate ? startOfUTCDate(document.entryDate) : null;
  let permittedStayDays = document.permittedStayDays ?? null;
  if (nextType !== 'visa') {
    entryDate = null;
    permittedStayDays = null;
  } else {
    if (data.entryDate !== undefined) {
      entryDate = data.entryDate ? dateOrThrow(data.entryDate, 'Entry date') : null;
    }
    if (data.permittedStayDays !== undefined) {
      permittedStayDays = data.permittedStayDays;
    }
  }
  ensureDateOrder(issueDate, expiryDate, entryDate);

  let renewalEntry = null;
  if (
    previousType === 'visa' &&
    nextType === 'visa' &&
    !sameCalendarDay(previousExpiry, expiryDate)
  ) {
    renewalEntry = {
      previousExpiryDate: previousExpiry,
      newExpiryDate: expiryDate,
      previousEntryDate: previousEntry,
      newEntryDate: entryDate,
      note: data.renewalNote || '',
      renewedAt: new Date(),
    };
  }

  document.type = nextType;
  document.title = data.title ?? document.title;
  document.country = data.country ?? document.country;
  document.issueDate = issueDate;
  document.expiryDate = expiryDate;
  document.notes = data.notes ?? document.notes;
  document.entryDate = entryDate;
  document.permittedStayDays = permittedStayDays;

  if (data.documentNumber) {
    document.documentNumberEncrypted = encryptText(data.documentNumber.trim());
    document.documentNumberLast4 = data.documentNumber.trim().slice(-4).toUpperCase();
  }

  if (previousType === 'visa' && nextType !== 'visa') {
    document.renewalLog = [];
  }
  if (renewalEntry) {
    document.renewalLog.push(renewalEntry);
  }

  const previousFileId = document.file?.fileId || null;
  let uploadedFileId = null;
  let shouldDeletePrevious = false;

  try {
    if (normalizedFile) {
      const metadata = await uploadEncryptedFile({
        buffer: normalizedFile.buffer,
        originalName: normalizedFile.originalName,
        contentType: normalizedFile.contentType,
        userId,
        documentId: document._id,
      });
      uploadedFileId = metadata.fileId;
      document.file = metadata;
      shouldDeletePrevious = Boolean(previousFileId);
    } else if (data.removeFile === true) {
      document.file = null;
      shouldDeletePrevious = Boolean(previousFileId);
    }
    await document.save();
  } catch (error) {
    if (uploadedFileId) await deleteEncryptedFile(uploadedFileId).catch(() => {});
    throw error;
  }

  if (shouldDeletePrevious && previousFileId) {
    await deleteEncryptedFile(previousFileId).catch((error) => {
      console.error('[documents] Could not delete replaced file:', error.message);
    });
  }

  return serializeDocument(document, now);
}

export async function deleteDocument(userId, documentId) {
  const document = await getOwnedDocument(userId, documentId);
  if (document.file?.fileId) {
    await deleteEncryptedFile(document.file.fileId);
  }
  await Trip.updateMany(
    { user: userId, visaDocument: document._id },
    { $set: { visaDocument: null } }
  );
  await document.deleteOne();
}

export async function getDocumentFileForDownload(userId, documentId) {
  const document = await getOwnedDocument(userId, documentId);
  if (!document.file?.fileId) {
    throw new ApiError(404, 'This document has no attached file.');
  }
  const buffer = await downloadEncryptedFile(document.file.fileId);
  return {
    buffer,
    filename: document.file.filename,
    contentType: document.file.contentType,
  };
}
