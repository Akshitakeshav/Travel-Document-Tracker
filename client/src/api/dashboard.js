import api, { unwrap } from './client.js';

export async function getDashboard() {
  return unwrap(await api.get('/dashboard'));
}
