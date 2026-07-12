import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { useAuth } from './AuthContext';
import {
  getOpenCashSession,
  openCashSession as openCashSessionDb,
  closeCashSession as closeCashSessionDb,
  createCashMovement,
} from '../database/cashRegisterRepository';
import type { CashSession, CashMovementType } from '../types/cashRegister';

type CashRegisterContextValue = {
  currentSession: CashSession | null;
  loading: boolean;
  error: string | null;
  refreshCurrentSession: () => Promise<void>;
  openSession: (amount: number, notes?: string) => Promise<void>;
  closeSession: (amount: number, notes?: string) => Promise<void>;
  addCashMovement: (type: CashMovementType, amount: number, reason: string) => Promise<void>;
};

const CashRegisterContext = createContext<CashRegisterContextValue | undefined>(undefined);

export function CashRegisterProvider({ children }: { children: ReactNode }) {
  const { currentUser } = useAuth();
  const [currentSession, setCurrentSession] = useState<CashSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshCurrentSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = await getOpenCashSession();
      setCurrentSession(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar la sesión de caja.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCurrentSession();
  }, [refreshCurrentSession]);

  const openSession = async (amount: number, notes: string = '') => {
    setError(null);
    try {
      await openCashSessionDb(amount, notes, currentUser?.id, currentUser?.name);
      await refreshCurrentSession();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al abrir caja.';
      setError(msg);
      throw new Error(msg);
    }
  };

  const closeSession = async (amount: number, notes: string = '') => {
    if (!currentSession) throw new Error('No hay sesión abierta.');
    setError(null);
    try {
      await closeCashSessionDb(currentSession.id, amount, notes, currentUser?.id, currentUser?.name);
      await refreshCurrentSession();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cerrar caja.';
      setError(msg);
      throw new Error(msg);
    }
  };

  const addCashMovement = async (type: CashMovementType, amount: number, reason: string) => {
    if (!currentSession) throw new Error('No hay sesión abierta.');
    setError(null);
    try {
      await createCashMovement(currentSession.id, type, amount, reason, currentUser?.id, currentUser?.name);
      await refreshCurrentSession();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al registrar movimiento.';
      setError(msg);
      throw new Error(msg);
    }
  };

  return (
    <CashRegisterContext.Provider
      value={{
        currentSession,
        loading,
        error,
        refreshCurrentSession,
        openSession,
        closeSession,
        addCashMovement,
      }}
    >
      {children}
    </CashRegisterContext.Provider>
  );
}

export function useCashRegister() {
  const context = useContext(CashRegisterContext);
  if (!context) {
    throw new Error('useCashRegister debe usarse dentro de CashRegisterProvider');
  }
  return context;
}
