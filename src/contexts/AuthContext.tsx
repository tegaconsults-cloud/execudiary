'use client';

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  ReactNode,
} from 'react';
import { User } from '@/types';
import { setAccessToken, clearAccessToken, logout as authLogout, getAccessToken } from '@/lib/auth';
import { get } from '@/lib/api-client';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (accessToken: string, user: User) => void;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: false,
  });

  const login = useCallback((accessToken: string, user: User) => {
    setAccessToken(accessToken);
    setState({
      user,
      isAuthenticated: true,
      isLoading: false,
    });
  }, []);

  const logout = useCallback(async () => {
    clearAccessToken();
    setState({ user: null, isAuthenticated: false, isLoading: false });
    await authLogout();
  }, []);

  const updateUser = useCallback((user: User) => {
    setState((prev) => ({ ...prev, user }));
  }, []);
  // Bootstrap the session from GET /api/auth/me when an access token is held
  // in memory (e.g. after a page reload) so permission gating keeps working.
  useEffect(() => {
    if (state.user || !getAccessToken()) return;
    let cancelled = false;
    get<User>('/api/auth/me')
      .then((user) => {
        if (!cancelled) {
          setState({ user, isAuthenticated: true, isLoading: false });
        }
      })
      .catch(() => {
        // 401 handling (including redirect to /login) lives in the api client.
      });
    return () => {
      cancelled = true;
    };
  }, [state.user]);

  return (
    <AuthContext.Provider value={{ ...state, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
