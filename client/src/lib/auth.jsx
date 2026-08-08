import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const AuthCtx = createContext(null);

async function call(path, body) {
  const res = await fetch('/api/auth' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  useEffect(() => {
    Promise.all([
      call('/me').catch(() => ({ user: null })),
      call('/config').catch(() => ({ googleEnabled: false })),
    ]).then(([me, cfg]) => {
      setUser(me.user);
      setGoogleEnabled(cfg.googleEnabled);
      setReady(true);
    });
  }, []);

  const login = useCallback(async (email, password) => {
    const { user } = await call('/login', { email, password });
    setUser(user);
    return user;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const { user } = await call('/register', { name, email, password });
    setUser(user);
    return user;
  }, []);

  const loginWithGoogle = useCallback(async (credential) => {
    const { user } = await call('/google', { credential });
    setUser(user);
    return user;
  }, []);

  const logout = useCallback(async () => {
    await call('/logout', {});
    setUser(null);
  }, []);

  return (
    <AuthCtx.Provider value={{ user, ready, googleEnabled, login, register, loginWithGoogle, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
