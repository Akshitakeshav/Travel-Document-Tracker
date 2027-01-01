import api, { unwrap } from './client.js';

export async function getReminderSettings() {
  return unwrap(await api.get('/reminders/settings'));
}

export async function updateReminderSettings(payload) {
  return unwrap(await api.put('/reminders/settings', payload));
}

export async function getReminderLogs() {
  return unwrap(await api.get('/reminders/logs'));
}
