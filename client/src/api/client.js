import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 30000,
  headers: { Accept: 'application/json' },
});

export function unwrap(response) {
  return response.data?.data;
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data;
  if (data?.errors?.length) {
    const details = [...new Set(data.errors.map((item) => item.message).filter(Boolean))];
    if (details.length > 0) {
      return data.message ? `${data.message} ${details.join(' ')}` : details.join(' ');
    }
  }
  if (data?.message) return data.message;
  if (error?.code === 'ECONNABORTED') return 'The request took too long. Please try again.';
  if (!error?.response) return 'Cannot reach the server. Check your connection and try again.';
  return fallback;
}

export default api;
