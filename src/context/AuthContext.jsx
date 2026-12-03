/* eslint-disable react-refresh/only-export-components -- context files export a provider and its hook */
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API_URL, createApiClient } from '../api/apiClient.js';
import { createApiSource } from '../api/apiSource.js';
import { createDemoSource, verifyDemoLogin } from '../api/demoSource.js';

// Both modes use the same ID + password login page:
//  - demo: VITE_API_URL is empty. Credentials are checked in the browser
//          against a hashed password; data comes from samplecohort.json.
//  - api:  VITE_API_URL is set. The Express API checks the password (bcrypt)
//          and returns a JWT that every request must carry.
export const APP_MODE = API_URL ? 'api' : 'demo';

const SESSION_KEY = 'chd-session';
const SESSION_HOURS = 8; // sign in again after 8 hours
const AuthContext = createContext(null);

function readSession() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    if (!s || s.mode !== APP_MODE || !s.expiresAt || Date.now() > s.expiresAt) return null;
    return s;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(readSession);
  const [notice, setNotice] = useState(null);

  const persist = (s) => {
    setSession(s);
    try {
      if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  };

  // Logout clears the session and every cached query. Saved student data
  // is kept, so edits are still there after signing back in.
  const logout = useCallback(
    (message = null) => {
      persist(null);
      queryClient.clear();
      setNotice(message);
    },
    [queryClient],
  );

  const login = useCallback(async (loginId, password) => {
    setNotice(null);
    const expiresAt = Date.now() + SESSION_HOURS * 3600 * 1000;
    if (APP_MODE === 'demo') {
      const user = await verifyDemoLogin(loginId, password);
      persist({ mode: 'demo', user, expiresAt });
      return;
    }
    const { request } = createApiClient({});
    const { token, user } = await request('/api/auth/login', { method: 'POST', body: { loginId, password } });
    persist({ mode: 'api', token, user, expiresAt });
  }, []);

  const source = useMemo(() => {
    if (!session) return null;
    if (session.mode === 'demo') return createDemoSource({ user: session.user });
    return createApiSource({ token: session.token, onUnauthorized: () => logout('Your session has expired. Please log in again.') });
  }, [session, logout]);

  const value = useMemo(
    () => ({
      mode: APP_MODE,
      user: session?.user || null,
      isLead: Boolean(session?.user),
      source,
      sessionKey: session ? `${session.mode}:${session.user.id}` : 'anon',
      notice,
      login,
      logout,
    }),
    [session, source, notice, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
