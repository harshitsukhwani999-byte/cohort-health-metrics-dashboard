/* eslint-disable react-refresh/only-export-components -- context files export a provider and its hook */
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API_URL, createApiClient } from '../api/apiClient.js';
import { createApiSource } from '../api/apiSource.js';
import { DEMO_USERS, clearDemoStore, createDemoSource } from '../api/demoSource.js';

// The app runs in one of two modes:
//  - demo: VITE_API_URL is empty. Sample JSON + predefined demo roles
//          (no real authentication: documented demo limitation).
//  - api:  VITE_API_URL is set. Real JWT login against the Express API.
export const APP_MODE = API_URL ? 'api' : 'demo';

const SESSION_KEY = 'chd-session';
const AuthContext = createContext(null);

function readSession() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    return s && s.mode === APP_MODE ? s : null;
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

  const logout = useCallback(
    (message = null) => {
      persist(null);
      clearDemoStore(); // PRD: clear demo data and auth state on logout
      queryClient.clear();
      setNotice(message);
    },
    [queryClient],
  );

  const loginDemo = useCallback((role, datasetKey) => {
    setNotice(null);
    persist({ mode: 'demo', user: DEMO_USERS[role], datasetKey });
  }, []);

  const loginApi = useCallback(async (email, password) => {
    setNotice(null);
    const { request } = createApiClient({});
    const { token, user } = await request('/api/auth/login', { method: 'POST', body: { email, password } });
    persist({ mode: 'api', token, user });
  }, []);

  const source = useMemo(() => {
    if (!session) return null;
    if (session.mode === 'demo') return createDemoSource({ user: session.user, datasetKey: session.datasetKey });
    return createApiSource({ token: session.token, onUnauthorized: () => logout('Your session has expired. Please log in again.') });
  }, [session, logout]);

  const value = useMemo(
    () => ({
      mode: APP_MODE,
      user: session?.user || null,
      isLead: session?.user?.role === 'PROGRAM_LEAD',
      source,
      sessionKey: session ? `${session.mode}:${session.user.id}:${session.datasetKey || ''}` : 'anon',
      notice,
      loginDemo,
      loginApi,
      logout,
    }),
    [session, source, notice, loginDemo, loginApi, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
