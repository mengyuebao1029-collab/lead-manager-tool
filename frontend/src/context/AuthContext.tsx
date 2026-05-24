import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type User } from '../api';

interface AuthCtx {
  user: User | null;
  users: User[];
  setUserId: (id: string) => void;
  loading: boolean;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<User[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.users().then((list) => {
      setUsers(list);
      const saved = localStorage.getItem('lead_mvp_user') || 'admin';
      const u = list.find((x) => x.id === saved) || list[0];
      setUser(u);
      setLoading(false);
    });
  }, []);

  const setUserId = (id: string) => {
    const u = users.find((x) => x.id === id);
    if (u) {
      setUser(u);
      localStorage.setItem('lead_mvp_user', id);
    }
  };

  return (
    <AuthContext.Provider value={{ user, users, setUserId, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
