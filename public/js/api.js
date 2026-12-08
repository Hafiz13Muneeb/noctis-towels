// ──────────────────────────────────────────────────────────────
// api.js — fetch wrapper for the NOCTIS API.
// Consistent envelope { ok, data } / { ok:false, error, details }.
// Admin JWT is kept in sessionStorage (cleared when tab closes).
// ──────────────────────────────────────────────────────────────

const TOKEN_KEY = 'noctis.admin.token';

export class ApiError extends Error {
  constructor(message, status = 0, details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export const token = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (value) => {
    if (value) sessionStorage.setItem(TOKEN_KEY, value);
    else sessionStorage.removeItem(TOKEN_KEY);
  },
};

async function request(path, { method = 'GET', body, formData } = {}) {
  const headers = {};
  if (!formData && body !== undefined) headers['Content-Type'] = 'application/json';

  const jwt = token.get();
  if (jwt) headers.Authorization = `Bearer ${jwt}`;

  let res;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError('Network error — is the server running?', 0);
  }

  let payload = {};
  try {
    payload = await res.json();
  } catch {
    /* non-JSON response — fall through to status check */
  }

  if (!res.ok || payload.ok === false) {
    throw new ApiError(payload?.error || `Request failed (${res.status})`, res.status, payload?.details);
  }

  return payload.data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  del: (path) => request(path, { method: 'DELETE' }),
  upload: (path, formData) => request(path, { method: 'POST', formData }),
};
