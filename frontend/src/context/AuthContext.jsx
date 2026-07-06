import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('teamflow_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then(({ user }) => setUser(user))
      .catch(() => localStorage.removeItem('teamflow_token'))
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const { token, user } = await api.post('/auth/login', { email, password });
    localStorage.setItem('teamflow_token', token);
    setUser(user);
  }

  async function register(name, email, password) {
    const { token, user } = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('teamflow_token', token);
    setUser(user);
  }

  function logout() {
    localStorage.removeItem('teamflow_token');
    setUser(null);
  }

  async function updatePreferences(prefs) {
    const { user } = await api.patch('/auth/me/preferences', prefs);
    setUser(user);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updatePreferences }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
