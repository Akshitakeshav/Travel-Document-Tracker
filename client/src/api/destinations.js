import api, { unwrap } from './client.js';

export async function listDestinations() {
  return unwrap(await api.get('/destinations'));
}

export async function getDestination(id) {
  return unwrap(await api.get(`/destinations/${id}`));
}

export async function downloadChecklistPdf(id) {
  return api.get(`/destinations/${id}/checklist.pdf`, {
    responseType: 'blob',
    timeout: 60000,
  });
}
