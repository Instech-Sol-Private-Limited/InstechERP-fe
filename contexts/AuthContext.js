'use client';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authAPI } from '../lib/api';
import { forgetCards } from '../lib/portrait';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const keepToken = (token) => {
    localStorage.setItem('token', token);
    // Only says that somebody is signed in, for middleware.js. The token itself stays out of it.
    document.cookie = `token=1; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`;
  };

  const saveSession = (token, userData) => {
    keepToken(token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  const clearSession = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    document.cookie = 'token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    setUser(null);
  };

  const fetchMe = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const { data } = await authAPI.me();
      setUser(data.user);
    } catch (err) {
      // Keep the session when the server is only unreachable or restarting.
      if ([401, 403].includes(err.response?.status)) clearSession();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
    window.addEventListener('account-changed', fetchMe);
    return () => window.removeEventListener('account-changed', fetchMe);
  }, [fetchMe]);

  const login = async (email, password) => {
    const { data } = await authAPI.login({ email, password });
    if (data.needsCode) return { ticket: data.ticket };
    saveSession(data.token, data.user);
    return { user: data.user };
  };

  // The second step, for whoever uses a code from their phone.
  const verify = async (ticket, code) => {
    const { data } = await authAPI.verifyCode({ ticket, code });
    saveSession(data.token, data.user);
    return { user: data.user };
  };

  const logout = () => {
    forgetCards();
    clearSession();
  };

  const retry = () => {
    setLoading(true);
    fetchMe();
  };

  const updateUser = (updates) => setUser((prev) => ({ ...prev, ...updates }));

  return (
    <AuthContext.Provider value={{ user, loading, retry, login, verify, logout, updateUser, renewSession: keepToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
