import api, { unwrap } from './client.js';

export async function listDocuments(params = {}) {
  return unwrap(await api.get('/documents', { params }));
}

export async function getDocument(id) {
  return unwrap(await api.get(`/documents/${id}`));
}

export async function createDocument(formData) {
  return unwrap(await api.post('/documents', formData, { timeout: 60000 }));
}

export async function updateDocument(id, formData) {
  return unwrap(await api.put(`/documents/${id}`, formData, { timeout: 60000 }));
}

export async function deleteDocument(id) {
  return unwrap(await api.delete(`/documents/${id}`));
}

export async function downloadDocumentFile(id) {
  return api.get(`/documents/${id}/file?download=1`, {
    responseType: 'blob',
    timeout: 60000,
  });
}
