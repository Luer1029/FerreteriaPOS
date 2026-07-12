import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  deleteSupplier as deleteSupplierFromDatabase,
  getAllSuppliers,
  insertSupplier,
  updateSupplier as updateSupplierInDatabase,
} from '../database/supplierRepository';
import type { Supplier } from '../types/supplier';

type SuppliersContextValue = {
  suppliers: Supplier[];
  loading: boolean;
  error: string | null;
  refreshSuppliers: () => Promise<void>;
  addSupplier: (supplier: Supplier) => Promise<void>;
  updateSupplier: (supplier: Supplier) => Promise<void>;
  deleteSupplier: (id: string) => Promise<void>;
};

const SuppliersContext = createContext<SuppliersContextValue | undefined>(undefined);

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error al acceder a los proveedores.';
}

export function SuppliersProvider({ children }: { children: ReactNode }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSuppliers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const stored = await getAllSuppliers();
      setSuppliers(stored);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSuppliers();
  }, [refreshSuppliers]);

  const addSupplier = async (supplier: Supplier) => {
    try {
      await insertSupplier(supplier);
      setSuppliers((current) =>
        [...current, supplier].sort((a, b) =>
          a.businessName.localeCompare(b.businessName, 'es-MX', { sensitivity: 'base' }),
        ),
      );
      setError(null);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
      throw operationError;
    }
  };

  const updateSupplier = async (updatedSupplier: Supplier) => {
    try {
      await updateSupplierInDatabase(updatedSupplier);
      setSuppliers((current) =>
        current
          .map((s) => (s.id === updatedSupplier.id ? { ...updatedSupplier } : s))
          .sort((a, b) => a.businessName.localeCompare(b.businessName, 'es-MX', { sensitivity: 'base' })),
      );
      setError(null);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
      throw operationError;
    }
  };

  const deleteSupplier = async (id: string) => {
    try {
      await deleteSupplierFromDatabase(id);
      setSuppliers((current) => current.filter((s) => s.id !== id));
      setError(null);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
      throw operationError;
    }
  };

  return (
    <SuppliersContext.Provider
      value={{ suppliers, loading, error, refreshSuppliers, addSupplier, updateSupplier, deleteSupplier }}>
      {children}
    </SuppliersContext.Provider>
  );
}

export function useSuppliers() {
  const context = useContext(SuppliersContext);

  if (!context) {
    throw new Error('useSuppliers debe usarse dentro de SuppliersProvider.');
  }

  return context;
}
