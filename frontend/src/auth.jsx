import { createContext, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from './api.js';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!tokenStore.get());

  useEffect(() => {
    if (!tokenStore.get()) return;
    api.get('/auth/me').then(setUser).catch(() => tokenStore.clear()).finally(() => setLoading(false));
  }, []);

  const finish = (r) => { tokenStore.set(r.token); setUser(r.user); };
  const login = async (email, password) => finish(await api.post('/auth/login', { email, password }));
  const register = async (name, email, password) => finish(await api.post('/auth/register', { name, email, password }));
  const logout = () => { tokenStore.clear(); setUser(null); };

  return <Ctx.Provider value={{ user, setUser, loading, login, register, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
