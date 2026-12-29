import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  loginRequest,
  logoutAllRequest,
  logoutRequest,
  refreshRequest,
  registerSessionExpiredHandler,
  setAccessToken,
} from '../services/api';
import type { AuthenticatedUser } from '../types/auth';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';
export type ActiveOutletId = string | 'ALL' | null;

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedUser | null;
  isAuthenticated: boolean;
  activeOutletId: ActiveOutletId;
  login: (email: string, password: string) => Promise<AuthenticatedUser>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  setActiveOutletId: (outletId: ActiveOutletId) => void;
  hasRole: (roleCode: string) => boolean;
  hasPermission: (permission: string) => boolean;
  canAccessOutlet: (outletId: string) => boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

function getDefaultOutletId(user: AuthenticatedUser): ActiveOutletId {
  const primary = user.outlets.find((outlet) => outlet.isPrimary);
  if (primary) {
    return primary.id;
  }
  if (user.outlets.length > 0) {
    return user.outlets[0].id;
  }
  return user.role.isGlobalScope ? 'ALL' : null;
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>('initializing');
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [activeOutletId, setActiveOutletIdState] = useState<ActiveOutletId>(null);

  const clearAuthState = useCallback(() => {
    setAccessToken(null);
    setUser((prev) => (prev === null ? prev : null));
    setActiveOutletIdState((prev) => (prev === null ? prev : null));
    setStatus((prev) => (prev === 'unauthenticated' ? prev : 'unauthenticated'));
  }, []);

  const applyAuthenticatedUser = useCallback((authenticatedUser: AuthenticatedUser) => {
    setUser(authenticatedUser);
    setActiveOutletIdState(getDefaultOutletId(authenticatedUser));
    setStatus('authenticated');
  }, []);

  // Register API client session-expiry callback.
  useEffect(() => {
    return registerSessionExpiredHandler(() => {
      clearAuthState();
    });
  }, [clearAuthState]);

  // Restore session on mount using deduplicated refreshRequest().
  // Safe under React 19 StrictMode: concurrent mount calls share one in-flight promise.
  useEffect(() => {
    let active = true;

    refreshRequest()
      .then((session) => {
        if (!active) return;
        setAccessToken(session.accessToken);
        applyAuthenticatedUser(session.user);
      })
      .catch(() => {
        if (!active) return;
        clearAuthState();
      });

    return () => {
      active = false;
    };
  }, [applyAuthenticatedUser, clearAuthState]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthenticatedUser> => {
      const session = await loginRequest(email, password);
      setAccessToken(session.accessToken);
      applyAuthenticatedUser(session.user);
      return session.user;
    },
    [applyAuthenticatedUser],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutRequest();
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  const logoutAll = useCallback(async (): Promise<void> => {
    try {
      await logoutAllRequest();
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  const hasRole = useCallback(
    (roleCode: string): boolean => {
      return user?.role.code === roleCode;
    },
    [user],
  );

  const hasPermission = useCallback(
    (permission: string): boolean => {
      return Boolean(user?.permissions.includes(permission));
    },
    [user],
  );

  const canAccessOutlet = useCallback(
    (outletId: string): boolean => {
      if (!user) return false;
      if (user.role.isGlobalScope) return true;
      return user.assignedOutletIds.includes(outletId);
    },
    [user],
  );

  const setActiveOutletId = useCallback(
    (outletId: ActiveOutletId): void => {
      if (!user) {
        setActiveOutletIdState(null);
        return;
      }
      if (outletId === null) {
        setActiveOutletIdState(null);
        return;
      }
      if (outletId === 'ALL') {
        if (user.role.isGlobalScope) {
          setActiveOutletIdState('ALL');
        }
        return;
      }
      if (user.role.isGlobalScope || user.assignedOutletIds.includes(outletId)) {
        setActiveOutletIdState(outletId);
      }
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      isAuthenticated: status === 'authenticated' && user !== null,
      activeOutletId,
      login,
      logout,
      logoutAll,
      setActiveOutletId,
      hasRole,
      hasPermission,
      canAccessOutlet,
    }),
    [
      status,
      user,
      activeOutletId,
      login,
      logout,
      logoutAll,
      setActiveOutletId,
      hasRole,
      hasPermission,
      canAccessOutlet,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
