import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import env from './config/env.js';
import { startReminderJob, stopReminderJob } from './jobs/reminderJob.js';

let server = null;
let shuttingDown = false;

async function start() {
  await connectDatabase();

  if (env.cronEnabled) {
    startReminderJob();
  } else {
    console.log('[reminders] In-process cron is disabled (CRON_ENABLED=false).');
  }

  server = app.listen(env.port, env.host, () => {
    console.log(`Smart Visa Tracker API listening on http://${env.host}:${env.port} (${env.nodeEnv})`);
  });
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[server] ${signal} received. Shutting down.`);
  stopReminderJob();

  const finish = async () => {
    await disconnectDatabase();
    process.exit(0);
  };

  if (server) {
    server.close(() => {
      finish().catch(() => process.exit(1));
    });
    setTimeout(() => process.exit(1), 10000).unref();
  } else {
    finish().catch(() => process.exit(1));
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start().catch((error) => {
  console.error('[startup] Server could not start:', error.message);
  process.exit(1);
});
