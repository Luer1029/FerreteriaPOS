import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import type { AuthenticatedUser, UserRole } from '../types/user';
import { authenticateUser, getUserById, ensureAdminUser } from '../database/userRepository';
import { canRole, type Permission } from '../constants/permissions';

const SESSION_KEY = 'FERRETERIA_POS_SESSION_USER_ID';

type AuthContextValue = {
  currentUser: AuthenticatedUser | null;
  loading: boolean;
  error: string | null;
  login: (u: string, p: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshCurrentUser: () => Promise<void>;
  isAuthenticated: boolean;
  hasRole: (role: UserRole) => boolean;
  can: (permission: Permission) => boolean;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshCurrentUser = useCallback(async () => {
    try {
      await ensureAdminUser();
      const userId = await SecureStore.getItemAsync(SESSION_KEY);
      if (userId) {
        const user = await getUserById(userId);
        if (user && user.isActive) {
          setCurrentUser(user);
        } else {
          await SecureStore.deleteItemAsync(SESSION_KEY);
          setCurrentUser(null);
        }
      } else {
        setCurrentUser(null);
      }
    } catch (err) {
      console.error('Error loading session:', err);
      setCurrentUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCurrentUser();
  }, [refreshCurrentUser]);

  const login = async (username: string, pass: string) => {
    setError(null);
    try {
      const user = await authenticateUser(username, pass);
      await SecureStore.setItemAsync(SESSION_KEY, user.id);
      setCurrentUser(user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al iniciar sesión';
      setError(msg);
      throw new Error(msg);
    }
  };

  const logout = async () => {
    setError(null);
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY);
      setCurrentUser(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cerrar sesión';
      setError(msg);
      throw new Error(msg);
    }
  };

  const hasRole = useCallback((role: UserRole) => {
    return currentUser?.role === role;
  }, [currentUser]);

  const can = useCallback((permission: Permission) => {
    return canRole(currentUser?.role, permission);
  }, [currentUser]);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loading,
        error,
        login,
        logout,
        refreshCurrentUser,
        isAuthenticated: !!currentUser,
        hasRole,
        can,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
}
