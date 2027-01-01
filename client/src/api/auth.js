import api, { unwrap } from './client.js';

export async function registerRequest(payload) {
  return unwrap(await api.post('/auth/register', payload));
}

export async function loginRequest(payload) {
  return unwrap(await api.post('/auth/login', payload));
}

export async function logoutRequest() {
  return unwrap(await api.post('/auth/logout'));
}

export async function getMe() {
  return unwrap(await api.get('/auth/me'));
}

export async function updateProfileRequest(payload) {
  return unwrap(await api.patch('/auth/profile', payload));
}

export async function changePasswordRequest(payload) {
  return unwrap(await api.patch('/auth/password', payload));
}
