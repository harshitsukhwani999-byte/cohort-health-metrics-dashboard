// Small fetch wrapper for the Express API. Errors are converted to ApiError
// using the backend's { error: { code, message } } shape.

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function createApiClient({ token, onUnauthorized }) {
  async function request(path, { method = 'GET', body, raw = false } = {}) {
    let res;
    try {
      res = await fetch(`${API_URL}${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.');
    }
    if (res.status === 401 && token) {
      // Token expired or invalid: sign out once instead of retrying forever.
      onUnauthorized?.();
    }
    if (!res.ok) {
      let payload = null;
      try {
        payload = await res.json();
      } catch {
        /* non-JSON error */
      }
      const err = payload?.error || {};
      throw new ApiError(res.status, err.code || 'HTTP_ERROR', err.message || `Request failed (${res.status}).`, err.details);
    }
    if (raw) return res;
    if (res.status === 204) return null;
    return res.json();
  }
  return { request };
}
