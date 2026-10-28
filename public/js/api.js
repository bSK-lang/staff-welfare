/* ─────────────────────────────────────────────────────────────────────────────
   API helper – wraps fetch with JWT auth header and unified error handling
───────────────────────────────────────────────────────────────────────────── */

const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('wf_token');
}

function setSession(data) {
  if (!data || !data.token) {
    throw new Error('Invalid session data received');
  }
  localStorage.setItem('wf_token', data.token);
  localStorage.setItem('wf_user',  JSON.stringify(data.user));
}

function clearSession() {
  localStorage.removeItem('wf_token');
  localStorage.removeItem('wf_user');
}

function getUser() {
  try { return JSON.parse(localStorage.getItem('wf_user')); }
  catch { return null; }
}

async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

    // Unauthorised – kick back to appropriate login page
    if (res.status === 401) {
      clearSession();
      // Check if we're on admin page to redirect to admin login
      if (window.location.pathname.includes('/admin')) {
        window.location.href = '/admin/login';
      } else {
        window.location.href = '/login';
      }
      return;
    }

    const data = await res.json().catch(() => ({}));

    // Password change required
    if (res.status === 403 && data.must_change_password) {
      window.location.href = '/change-password';
      return;
    }

    // Permission denied (role-based restriction) — throw as a regular error, don't redirect
    if (res.status === 403 && data.error) {
      throw new Error(data.error);
    }

    // Other 403 with no error body = session/auth problem — kick to login
    if (res.status === 403) {
      clearSession();
      if (window.location.pathname.includes('/admin')) {
        window.location.href = '/admin/login';
      } else {
        window.location.href = '/login';
      }
      return;
    }

    if (!res.ok) {
      const msg = data.error || (data.errors && data.errors.map(e => e.msg).join(', ')) || 'Request failed';
      throw new Error(msg);
    }
    return data;
  } catch (err) {
    // Network or fetch error
    if (err instanceof TypeError) {
      throw new Error('Unable to connect to server. Please check your internet connection.');
    }
    throw err;
  }
}

const api = {
  get:    (path)         => apiFetch(path),
  post:   (path, body)   => apiFetch(path, { method: 'POST',   body: JSON.stringify(body) }),
  put:    (path, body)   => apiFetch(path, { method: 'PUT',    body: JSON.stringify(body) }),
  patch:  (path, body)   => apiFetch(path, { method: 'PATCH',  body: JSON.stringify(body) }),
  delete: (path)         => apiFetch(path, { method: 'DELETE' }),
};
