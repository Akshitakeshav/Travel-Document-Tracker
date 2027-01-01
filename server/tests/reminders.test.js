import './helpers/testEnv.js';
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import NotificationLog from '../src/models/NotificationLog.js';
import { buildReminderEmail } from '../src/services/emailService.js';
import { processReminders } from '../src/services/reminderService.js';
import { addCalendarDays, todayFor } from '../src/utils/dates.js';
import { createDocumentFor, createUser } from './helpers/factories.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers/testDb.js';

const NOW = new Date('2026-01-15T09:00:00.000Z');
const TODAY = todayFor(NOW, 'UTC');
const daysFromNow = (days) => addCalendarDays(TODAY, days);

function fakeSender({ failFirst = false } = {}) {
  const calls = [];
  let failedOnce = false;
  const sendEmail = async (message) => {
    const { subject } = buildReminderEmail({
      recipientName: message.recipientName,
      documentTitle: message.documentTitle,
      documentType: message.documentType,
      expiryDate: message.expiryDate,
      daysRemaining: message.daysRemaining,
    });
    calls.push({ ...message, subject });
    if (failFirst && !failedOnce) {
      failedOnce = true;
      throw new Error('Provider unavailable');
    }
    return { messageId: `msg-${calls.length}` };
  };
  return { calls, sendEmail };
}

const silentLogger = { error() {}, log() {} };

before(async () => {
  await startTestDb();
  await NotificationLog.init();
});
after(stopTestDb);
beforeEach(clearTestDb);

test('sends one email at 90, 60 and 30 days and never sends the same reminder twice', async () => {
  const { user } = await createUser({ email: 'reminders@test.local' });
  await createDocumentFor(user._id, { title: 'Passport 90', expiryDate: daysFromNow(90) });
  await createDocumentFor(user._id, { title: 'Visa 60', type: 'visa', expiryDate: daysFromNow(60) });
  await createDocumentFor(user._id, { title: 'Insurance 30', type: 'insurance', expiryDate: daysFromNow(30) });
  await createDocumentFor(user._id, { title: 'Vaccination 120', type: 'vaccination', expiryDate: daysFromNow(120) });
  await createDocumentFor(user._id, { title: 'Old passport', expiryDate: daysFromNow(-1) });

  const sender = fakeSender();
  const first = await processReminders({ now: NOW, sendEmail: sender.sendEmail, logger: silentLogger });

  assert.equal(first.documentsChecked, 4);
  assert.equal(first.remindersClaimed, 3);
  assert.equal(first.sent, 3);
  assert.equal(first.failed, 0);
  assert.equal(sender.calls.length, 3);
  assert.deepEqual(sender.calls.map((call) => call.offsetDays).sort((a, b) => a - b), [30, 60, 90]);
  assert.deepEqual(
    sender.calls.map((call) => call.documentTitle).sort(),
    ['Insurance 30', 'Passport 90', 'Visa 60']
  );
  assert.ok(sender.calls.every((call) => call.to === 'reminders@test.local'));

  const logs = await NotificationLog.find({ user: user._id }).sort({ offsetDays: -1 });
  assert.equal(logs.length, 3);
  assert.ok(logs.every((log) => log.status === 'sent' && log.sentAt && log.providerMessageId));
  assert.deepEqual(logs.map((log) => log.offsetDays), [90, 60, 30]);
  assert.equal(new Set(logs.map((log) => log.dedupeKey)).size, 3);

  const second = await processReminders({ now: NOW, sendEmail: sender.sendEmail, logger: silentLogger });
  assert.equal(second.remindersClaimed, 0);
  assert.equal(second.sent, 0);
  assert.equal(second.alreadySentOrPending, 3);
  assert.equal(sender.calls.length, 3);
  assert.equal(await NotificationLog.countDocuments({}), 3);
});

test('custom offsets work, send one catch-up reminder and do not duplicate', async () => {
  const { user } = await createUser({ offsetsDays: [45, 10] });
  await createDocumentFor(user._id, { title: 'Passport 30', expiryDate: daysFromNow(30) });
  await createDocumentFor(user._id, { title: 'Visa 5', type: 'visa', expiryDate: daysFromNow(5) });
  await createDocumentFor(user._id, { title: 'Insurance 60', type: 'insurance', expiryDate: daysFromNow(60) });

  const sender = fakeSender();
  const first = await processReminders({ now: NOW, sendEmail: sender.sendEmail, logger: silentLogger });
  assert.equal(first.sent, 2);
  assert.equal(sender.calls.length, 2);

  const byTitle = Object.fromEntries(sender.calls.map((call) => [call.documentTitle, call]));
  assert.equal(byTitle['Passport 30'].offsetDays, 45);
  assert.equal(byTitle['Passport 30'].daysRemaining, 30);
  assert.equal(byTitle['Visa 5'].offsetDays, 10);
  assert.equal(byTitle['Visa 5'].daysRemaining, 5);
  assert.equal(byTitle['Insurance 60'], undefined);
  assert.match(byTitle['Visa 5'].subject, /5 days/);

  const second = await processReminders({ now: NOW, sendEmail: sender.sendEmail, logger: silentLogger });
  assert.equal(second.sent, 0);
  assert.equal(sender.calls.length, 2);
});

test('failed email delivery is logged and retried once, then never sent again', async () => {
  const { user } = await createUser();
  await createDocumentFor(user._id, { title: 'Passport 90', expiryDate: daysFromNow(90) });

  const sender = fakeSender({ failFirst: true });
  const first = await processReminders({ now: NOW, sendEmail: sender.sendEmail, logger: silentLogger });
  assert.equal(first.failed, 1);
  assert.equal(first.sent, 0);
  assert.equal(sender.calls.length, 1);

  let log = await NotificationLog.findOne({ user: user._id });
  assert.equal(log.status, 'failed');
  assert.equal(log.error, 'Provider unavailable');

  const second = await processReminders({ now: NOW, sendEmail: sender.sendEmail, logger: silentLogger });
  assert.equal(second.sent, 1);
  assert.equal(second.failed, 0);
  assert.equal(sender.calls.length, 2);

  log = await NotificationLog.findOne({ user: user._id });
  assert.equal(log.status, 'sent');
  assert.equal(log.error, '');
  assert.equal(log.providerMessageId, 'msg-2');

  const third = await processReminders({ now: NOW, sendEmail: sender.sendEmail, logger: silentLogger });
  assert.equal(third.sent, 0);
  assert.equal(sender.calls.length, 2);
  assert.equal(await NotificationLog.countDocuments({}), 1);
});

test('email-disabled and inactive users receive no reminders', async () => {
  const { user: disabled } = await createUser({ emailEnabled: false });
  const { user: inactive } = await createUser({ isActive: false });
  await createDocumentFor(disabled._id, { expiryDate: daysFromNow(30) });
  await createDocumentFor(inactive._id, { expiryDate: daysFromNow(30) });

  const sender = fakeSender();
  const summary = await processReminders({ now: NOW, sendEmail: sender.sendEmail, logger: silentLogger });
  assert.equal(summary.sent, 0);
  assert.equal(sender.calls.length, 0);
  assert.equal(await NotificationLog.countDocuments({}), 0);
});
