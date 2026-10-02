import { createContext, useContext, useState, useEffect } from 'react';
import { getUser, clearSession, setSession, api } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getUser());

  // Persist user state from localStorage on mount
  useEffect(() => { setUser(getUser()); }, []);

  async function login(username, password) {
    const data = await api.post('/auth/admin-login', { username, password });
    if (data?.mfa_required) return data; // caller handles MFA step
    setSession(data);
    setUser(data.user);
    return data;
  }

  async function loginMfa(mfaToken, totpCode) {
    const data = await api.post('/auth/admin-login-mfa', {
      mfa_token: mfaToken, totp_code: totpCode,
    });
    setSession(data);
    setUser(data.user);
    return data;
  }

  async function logout() {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    clearSession();
    setUser(null);
    window.location.href = '/admin/login';
  }

  const isAdmin = user?.type === 'admin' || user?.role === 'admin';

  return (
    <AuthContext.Provider value={{ user, isAdmin, login, loginMfa, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
