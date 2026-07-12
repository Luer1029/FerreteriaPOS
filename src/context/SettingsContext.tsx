import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { getStoreSettings, saveStoreSettings } from '../database/settingsRepository';
import type { StoreSettings } from '../types/storeSettings';

type SettingsContextValue = {
  settings: StoreSettings;
  loading: boolean;
  error: string | null;
  refreshSettings: () => Promise<void>;
  updateSettings: (settings: StoreSettings) => Promise<void>;
};

const DEFAULT_SETTINGS: StoreSettings = {
  id: 'store-settings',
  businessName: 'Ferretería POS',
  ownerName: '',
  phone: '',
  address: '',
  taxId: '',
  ticketMessage: 'Gracias por su compra',
  currency: 'MXN',
  lowStockLimit: 5,
  updatedAt: '',
};

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error al acceder a la configuración.';
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const stored = await getStoreSettings();
      setSettings(stored);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  const updateSettings = async (updatedSettings: StoreSettings) => {
    try {
      await saveStoreSettings(updatedSettings);
      setSettings(updatedSettings);
      setError(null);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
      throw operationError;
    }
  };

  return (
    <SettingsContext.Provider
      value={{ settings, loading, error, refreshSettings, updateSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);

  if (!context) {
    throw new Error('useSettings debe usarse dentro de SettingsProvider.');
  }

  return context;
}
