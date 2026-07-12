import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Customer, CreateCustomerInput, UpdateCustomerInput } from '../types/customer';
import { getAllCustomers, getActiveCustomers, createCustomer, updateCustomer, activateCustomer, deactivateCustomer } from '../database/customerRepository';

interface CustomersContextData {
  customers: Customer[];
  activeCustomers: Customer[];
  loading: boolean;
  error: string | null;
  refreshCustomers: () => Promise<void>;
  addCustomer: (input: CreateCustomerInput) => Promise<void>;
  editCustomer: (input: UpdateCustomerInput) => Promise<void>;
  toggleCustomerStatus: (id: string, active: boolean) => Promise<void>;
}

const CustomersContext = createContext<CustomersContextData | undefined>(undefined);

export function CustomersProvider({ children }: { children: ReactNode }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [activeCustomers, setActiveCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [all, active] = await Promise.all([
        getAllCustomers(),
        getActiveCustomers()
      ]);
      setCustomers(all);
      setActiveCustomers(active);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar clientes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCustomers();
  }, [refreshCustomers]);

  const addCustomer = async (input: CreateCustomerInput) => {
    await createCustomer(input);
    await refreshCustomers();
  };

  const editCustomer = async (input: UpdateCustomerInput) => {
    await updateCustomer(input);
    await refreshCustomers();
  };

  const toggleCustomerStatus = async (id: string, active: boolean) => {
    if (active) {
      await activateCustomer(id);
    } else {
      await deactivateCustomer(id);
    }
    await refreshCustomers();
  };

  return (
    <CustomersContext.Provider
      value={{
        customers,
        activeCustomers,
        loading,
        error,
        refreshCustomers,
        addCustomer,
        editCustomer,
        toggleCustomerStatus,
      }}
    >
      {children}
    </CustomersContext.Provider>
  );
}

export function useCustomers() {
  const context = useContext(CustomersContext);
  if (!context) {
    throw new Error('useCustomers debe usarse dentro de un CustomersProvider');
  }
  return context;
}
