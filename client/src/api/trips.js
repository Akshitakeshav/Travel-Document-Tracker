import api, { unwrap } from './client.js';

export async function listTrips() {
  return unwrap(await api.get('/trips'));
}

export async function createTrip(payload) {
  return unwrap(await api.post('/trips', payload));
}

export async function updateTrip(id, payload) {
  return unwrap(await api.put(`/trips/${id}`, payload));
}

export async function deleteTrip(id) {
  return unwrap(await api.delete(`/trips/${id}`));
}
