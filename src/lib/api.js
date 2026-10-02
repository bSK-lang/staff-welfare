/**
 * API fetch wrapper — shared by all Next.js pages.
 * Mirrors the existing public/js/api.js behaviour exactly.
 * Works only in the browser (localStorage, window.location).
 */

const API_BASE = '/api';

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('wf_token');
}

export function getUser() {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem('wf_user') ?? ''); }
  catch { return null; }
}

export function setSession(data) {
  if (!data?.token) throw new Error('Invalid session data received');
  localStorage.setItem('wf_token', data.token);
  localStorage.setItem('wf_user', JSON.stringify(data.user));
}

export function clearSession() {
  localStorage.removeItem('wf_token');
  localStorage.removeItem('wf_user');
}

async function apiFetch(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options.headers ?? {}),
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error('Unable to connect to server. Check your internet connection.');
  }

  if (res.status === 401) {
    clearSession();
    const isAdmin = typeof window !== 'undefined' &&
      window.location.pathname.includes('/admin');
    window.location.replace(isAdmin ? '/admin/login' : '/login');
    return new Promise(() => {}); // navigation in progress
  }

  let data;
  try { data = await res.json(); } catch { data = {}; }

  if (res.status === 403 && data.must_change_password) {
    window.location.replace('/change-password');
    return new Promise(() => {});
  }
  if (res.status === 403) {
    clearSession();
    const isAdmin = typeof window !== 'undefined' &&
      window.location.pathname.includes('/admin');
    window.location.replace(isAdmin ? '/admin/login' : '/login');
    return new Promise(() => {});
  }

  if (!res.ok) {
    const msg = data.error
      ?? (Array.isArray(data.errors) ? data.errors.map(e => e.msg).join(', ') : null)
      ?? 'Request failed';
    throw new Error(msg);
  }

  return data;
}

export const api = {
  get:    (path)        => apiFetch(path),
  post:   (path, body)  => apiFetch(path, { method: 'POST',   body: body instanceof FormData ? body : JSON.stringify(body) }),
  put:    (path, body)  => apiFetch(path, { method: 'PUT',    body: JSON.stringify(body) }),
  patch:  (path, body)  => apiFetch(path, { method: 'PATCH',  body: JSON.stringify(body) }),
  delete: (path)        => apiFetch(path, { method: 'DELETE' }),
  upload: (path, form)  => apiFetch(path, { method: 'POST',   body: form }),
};
