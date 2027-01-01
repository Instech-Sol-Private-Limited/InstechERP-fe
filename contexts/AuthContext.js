'use client';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authAPI } from '../lib/api';
import { forgetCards } from '../lib/portrait';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const saveSession = (token, userData) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    document.cookie = `token=${token}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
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
  }, [fetchMe]);

  const login = async (email, password) => {
    const { data } = await authAPI.login({ email, password });
    saveSession(data.token, data.user);
    return data.user;
  };

  const register = async (name, email, password, currency, role = 'admin') => {
    const { data } = await authAPI.register({ name, email, password, currency, role });
    saveSession(data.token, data.user);
    return data.user;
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
    <AuthContext.Provider value={{ user, loading, retry, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
