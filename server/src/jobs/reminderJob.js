import cron from 'node-cron';
import env from '../config/env.js';
import { processReminders } from '../services/reminderService.js';

let task = null;

export function startReminderJob() {
  if (task) return task;
  if (!cron.validate(env.reminderCronSchedule)) {
    throw new Error(`Invalid REMINDER_CRON_SCHEDULE: ${env.reminderCronSchedule}`);
  }

  task = cron.schedule(
    env.reminderCronSchedule,
    async () => {
      try {
        const summary = await processReminders();
        console.log(
          `[reminders] Run complete: checked=${summary.documentsChecked} sent=${summary.sent} failed=${summary.failed}`
        );
      } catch (error) {
        console.error('[reminders] Job failed:', error);
      }
    },
    { timezone: env.reminderCronTimezone }
  );

  console.log(
    `[reminders] Daily job scheduled (${env.reminderCronSchedule}, ${env.reminderCronTimezone})`
  );
  return task;
}

export function stopReminderJob() {
  if (task) {
    task.stop();
    task = null;
  }
}
