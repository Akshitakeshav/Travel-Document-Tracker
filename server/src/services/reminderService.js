import env from '../config/env.js';
import Document from '../models/Document.js';
import NotificationLog from '../models/NotificationLog.js';
import ReminderSetting from '../models/ReminderSetting.js';
import { daysBetween, toISODate, todayFor } from '../utils/dates.js';
import { buildReminderEmail, sendReminderEmail } from './emailService.js';

const MAX_ERROR_LENGTH = 500;

async function claimNotification({ setting, document, offsetDays, remainingDays, now }) {
  const userId = String(setting.user._id);
  const expiryIso = toISODate(document.expiryDate);
  const dedupeKey = `${userId}:${document._id}:${offsetDays}:${expiryIso}`;
  const user = setting.user;

  const { subject } = buildReminderEmail({
    recipientName: user.name,
    documentTitle: document.title,
    documentType: document.type,
    expiryDate: document.expiryDate,
    daysRemaining: remainingDays,
  });

  const existing = await NotificationLog.findOne({ dedupeKey });
  if (existing) {
    if (existing.status !== 'failed') {
      // sent = never send again. pending = a previous run may have delivered it.
      return null;
    }
    // A failed attempt was not delivered, so it may be claimed once more.
    return NotificationLog.findOneAndUpdate(
      { _id: existing._id, status: 'failed' },
      {
        $set: {
          status: 'pending',
          subject,
          recipientEmail: user.email,
          error: '',
          attemptedAt: now,
        },
      },
      { new: true }
    );
  }

  try {
    return await NotificationLog.create({
      user: userId,
      document: document._id,
      offsetDays,
      expiryDate: document.expiryDate,
      dedupeKey,
      recipientEmail: user.email,
      subject,
      status: 'pending',
      attemptedAt: now,
    });
  } catch (error) {
    if (error?.code === 11000) return null;
    throw error;
  }
}

/**
 * Process every active user with email reminders enabled.
 *
 * Offset choice: for each document with more than 0 days left, use the
 * smallest configured offset that is >= days remaining. This sends exactly at
 * 90 / 60 / 30 days when the job runs daily, sends only one catch-up reminder
 * after missed runs, and never sends more than one email per offset and expiry.
 */
export async function processReminders({
  now = new Date(),
  sendEmail = sendReminderEmail,
  logger = console,
} = {}) {
  const timeZone = env.appTimezone;
  const today = todayFor(now, timeZone);
  const summary = {
    runAt: now.toISOString(),
    documentsChecked: 0,
    remindersClaimed: 0,
    sent: 0,
    failed: 0,
    alreadySentOrPending: 0,
    errors: [],
  };

  const settingsList = await ReminderSetting.find({ emailEnabled: true })
    .populate('user', 'name email isActive')
    .lean();

  for (const setting of settingsList) {
    const user = setting.user;
    if (!user || !user.isActive) continue;

    const offsets = [...new Set((setting.offsetsDays || []).map(Number))]
      .filter((value) => Number.isInteger(value) && value >= 1 && value <= 365)
      .sort((a, b) => a - b);
    if (offsets.length === 0) continue;

    const documents = await Document.find({
      user: user._id,
      expiryDate: { $gt: today },
    })
      .select('title type expiryDate')
      .lean();

    for (const document of documents) {
      summary.documentsChecked += 1;
      const remainingDays = daysBetween(today, document.expiryDate);
      if (remainingDays <= 0) continue;

      const offsetDays = offsets.find((offset) => offset >= remainingDays);
      if (offsetDays === undefined) continue;

      const claimed = await claimNotification({
        setting,
        document,
        offsetDays,
        remainingDays,
        now,
      });
      if (!claimed) {
        summary.alreadySentOrPending += 1;
        continue;
      }

      summary.remindersClaimed += 1;

      let providerMessageId = '';
      try {
        const result = await sendEmail({
          to: user.email,
          recipientName: user.name,
          documentTitle: document.title,
          documentType: document.type,
          expiryDate: document.expiryDate,
          daysRemaining: remainingDays,
          offsetDays,
        });
        providerMessageId = result?.messageId || '';
      } catch (error) {
        const message = String(error?.message || 'Email delivery failed.').slice(0, MAX_ERROR_LENGTH);
        await NotificationLog.updateOne(
          { _id: claimed._id, status: 'pending' },
          { $set: { status: 'failed', error: message, attemptedAt: new Date() } }
        );
        summary.failed += 1;
        summary.errors.push({ documentId: String(document._id), message });
        logger.error?.(`[reminders] Delivery failed for document ${document._id}: ${message}`);
        continue;
      }

      // Email was accepted by the provider. Never turn this into "failed" if
      // the status update fails; a pending row prevents a duplicate send.
      try {
        await NotificationLog.updateOne(
          { _id: claimed._id },
          {
            $set: {
              status: 'sent',
              sentAt: new Date(),
              providerMessageId,
              error: '',
            },
          }
        );
        summary.sent += 1;
      } catch (error) {
        const message = String(error?.message || 'Could not save delivery status.').slice(0, MAX_ERROR_LENGTH);
        summary.errors.push({ documentId: String(document._id), message });
        logger.error?.(`[reminders] Status update failed for document ${document._id}: ${message}`);
      }
    }
  }

  return summary;
}
