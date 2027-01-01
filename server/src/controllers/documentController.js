import asyncHandler from '../utils/asyncHandler.js';
import { safeContentDisposition } from '../utils/filename.js';
import {
  createDocument,
  deleteDocument,
  getDocumentFileForDownload,
  getDocumentForUser,
  listDocuments,
  updateDocument,
} from '../services/documentService.js';

export const list = asyncHandler(async (req, res) => {
  const documents = await listDocuments(req.user._id, req.query);
  res.json({ success: true, data: documents });
});

export const getOne = asyncHandler(async (req, res) => {
  const document = await getDocumentForUser(req.user._id, req.params.id);
  res.json({ success: true, data: document });
});

export const create = asyncHandler(async (req, res) => {
  const document = await createDocument({
    userId: req.user._id,
    data: req.body,
    file: req.file,
  });
  res.status(201).json({ success: true, data: document });
});

export const update = asyncHandler(async (req, res) => {
  const document = await updateDocument({
    userId: req.user._id,
    documentId: req.params.id,
    data: req.body,
    file: req.file,
  });
  res.json({ success: true, data: document });
});

export const remove = asyncHandler(async (req, res) => {
  await deleteDocument(req.user._id, req.params.id);
  res.json({ success: true, data: { message: 'Document deleted.' } });
});

export const downloadFile = asyncHandler(async (req, res) => {
  const { buffer, filename, contentType } = await getDocumentFileForDownload(
    req.user._id,
    req.params.id
  );
  const disposition = req.query.download === '1' ? 'attachment' : 'inline';

  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Length', buffer.length);
  res.setHeader('Content-Disposition', safeContentDisposition(filename, disposition));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).send(buffer);
});
