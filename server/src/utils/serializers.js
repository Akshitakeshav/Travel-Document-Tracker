import { getExpiryInfo } from '../services/expiryService.js';
import { getOverstayWarning } from '../services/overstayService.js';
import {
  DOCUMENT_TYPE_LABELS,
  EXPIRY_STATUS_LABELS,
  TRIP_PURPOSE_LABELS,
  SUPPORT_CATEGORY_LABELS,
} from './labels.js';

function plain(value) {
  return typeof value?.toObject === 'function' ? value.toObject() : value;
}

export function serializeUser(user) {
  const data = plain(user) || {};
  return {
    id: String(data._id),
    name: data.name,
    email: data.email,
    role: data.role,
    isActive: data.isActive,
    lastLoginAt: data.lastLoginAt || null,
    lastSeenAt: data.lastSeenAt || null,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export function serializeDocument(document, now = new Date()) {
  const data = plain(document);
  const expiry = getExpiryInfo(data.expiryDate, now);

  return {
    id: String(data._id),
    type: data.type,
    typeLabel: DOCUMENT_TYPE_LABELS[data.type] || data.type,
    title: data.title,
    numberMasked: data.documentNumberLast4 ? `•••• ${data.documentNumberLast4}` : '••••',
    country: data.country || '',
    issueDate: data.issueDate,
    expiryDate: data.expiryDate,
    entryDate: data.entryDate || null,
    permittedStayDays: data.permittedStayDays ?? null,
    notes: data.notes || '',
    renewalLog: (data.renewalLog || []).map((entry) => ({
      id: String(entry._id),
      previousExpiryDate: entry.previousExpiryDate,
      newExpiryDate: entry.newExpiryDate,
      previousEntryDate: entry.previousEntryDate || null,
      newEntryDate: entry.newEntryDate || null,
      note: entry.note || '',
      renewedAt: entry.renewedAt,
    })),
    file: data.file?.filename
      ? {
          filename: data.file.filename,
          contentType: data.file.contentType,
          size: data.file.size,
        }
      : null,
    status: expiry.status,
    statusLabel: EXPIRY_STATUS_LABELS[expiry.status],
    daysUntilExpiry: expiry.daysUntilExpiry,
    overstay: getOverstayWarning(data, now),
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export function serializeTrip(trip) {
  const data = plain(trip);
  const visa = data.visaDocument && data.visaDocument.title ? data.visaDocument : null;
  return {
    id: String(data._id),
    destinationCountry: data.destinationCountry,
    city: data.city || '',
    entryDate: data.entryDate,
    exitDate: data.exitDate || null,
    purpose: data.purpose,
    purposeLabel: TRIP_PURPOSE_LABELS[data.purpose] || data.purpose,
    visa: visa
      ? { id: String(visa._id), title: visa.title, expiryDate: visa.expiryDate }
      : null,
    notes: data.notes || '',
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export function serializeDestination(destination) {
  const data = plain(destination);
  const updatedBy = data.updatedBy && data.updatedBy.name ? data.updatedBy.name : null;
  return {
    id: String(data._id),
    country: data.country,
    notes: data.notes || '',
    items: (data.items || []).map((item, index) => ({
      id: item._id ? String(item._id) : String(index),
      label: item.label,
      details: item.details || '',
      required: item.required !== false,
    })),
    updatedBy,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export function serializeSupportQuery(query) {
  const data = plain(query);
  const user = data.user && data.user.email ? data.user : null;
  const reply = data.reply
    ? {
        message: data.reply.message,
        repliedAt: data.reply.repliedAt,
        repliedBy:
          data.reply.repliedBy && data.reply.repliedBy.name
            ? { id: String(data.reply.repliedBy._id), name: data.reply.repliedBy.name }
            : null,
      }
    : null;

  return {
    id: String(data._id),
    subject: data.subject,
    category: data.category,
    categoryLabel: SUPPORT_CATEGORY_LABELS[data.category] || data.category,
    message: data.message,
    status: data.status,
    reply,
    user: user
      ? { id: String(user._id), name: user.name, email: user.email }
      : undefined,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export function serializeNotification(log) {
  const data = plain(log);
  const user = data.user && data.user.email ? data.user : null;
  const document = data.document && data.document.title ? data.document : null;
  return {
    id: String(data._id),
    status: data.status,
    channel: data.channel,
    offsetDays: data.offsetDays,
    expiryDate: data.expiryDate,
    recipientEmail: data.recipientEmail,
    subject: data.subject,
    providerMessageId: data.providerMessageId || '',
    error: data.error || '',
    attemptedAt: data.attemptedAt || null,
    sentAt: data.sentAt || null,
    createdAt: data.createdAt,
    user: user ? { id: String(user._id), name: user.name, email: user.email } : null,
    document: document
      ? { id: String(document._id), title: document.title, type: document.type }
      : null,
  };
}
