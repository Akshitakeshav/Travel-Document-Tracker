import api, { unwrap } from './client.js';

export async function listMyQueries() {
  return unwrap(await api.get('/support'));
}

export async function createQuery(payload) {
  return unwrap(await api.post('/support', payload));
}
