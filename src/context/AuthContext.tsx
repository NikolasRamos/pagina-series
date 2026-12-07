import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { AuthService, Session } from '../services/auth';
import type { RegisterInput, UserCredentials } from '../types';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  status: AuthStatus;
  session: Session | null;
  login: (input: UserCredentials) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  authService: AuthService;
  children: ReactNode;
}

export function AuthProvider({ authService, children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    let active = true;

    authService
      .getSession()
      .then((activeSession) => {
        if (!active) {
          return;
        }

        setSession(activeSession);
        setStatus(activeSession ? 'authenticated' : 'anonymous');
      })
      .catch(() => {
        if (!active) {
          return;
        }

        setSession(null);
        setStatus('anonymous');
      });

    return () => {
      active = false;
    };
  }, [authService]);

  const login = useCallback(
    async (input: UserCredentials) => {
      const nextSession = await authService.login(input);
      setSession(nextSession);
      setStatus('authenticated');
    },
    [authService],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const nextSession = await authService.register(input);
      setSession(nextSession);
      setStatus('authenticated');
    },
    [authService],
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setSession(null);
    setStatus('anonymous');
  }, [authService]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, session, login, register, logout }),
    [status, session, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (context === null) {
    throw new Error('useAuth debe usarse dentro de <AuthProvider>.');
  }

  return context;
}
