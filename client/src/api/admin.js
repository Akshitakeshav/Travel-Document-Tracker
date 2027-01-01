import api, { unwrap } from './client.js';

export async function getAdminOverview() {
  return unwrap(await api.get('/admin/overview'));
}

export async function listAdminUsers(params = {}) {
  return unwrap(await api.get('/admin/users', { params }));
}

export async function updateAdminUser(id, payload) {
  return unwrap(await api.patch(`/admin/users/${id}`, payload));
}

export async function getComplianceReport() {
  return unwrap(await api.get('/admin/compliance'));
}

export async function getAdminReminderLogs(status) {
  const params = status ? { status } : {};
  return unwrap(await api.get('/admin/reminders', { params }));
}

export async function listAdminDestinations() {
  return unwrap(await api.get('/admin/destinations'));
}

export async function createAdminDestination(payload) {
  return unwrap(await api.post('/admin/destinations', payload));
}

export async function updateAdminDestination(id, payload) {
  return unwrap(await api.patch(`/admin/destinations/${id}`, payload));
}

export async function deleteAdminDestination(id) {
  return unwrap(await api.delete(`/admin/destinations/${id}`));
}

export async function listAdminSupport(status) {
  const params = status ? { status } : {};
  return unwrap(await api.get('/admin/support', { params }));
}

export async function replyAdminSupport(id, message) {
  return unwrap(await api.patch(`/admin/support/${id}/reply`, { message }));
}
