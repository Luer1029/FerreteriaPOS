import { createContext, useContext, useState, type ReactNode } from 'react';

interface DatabaseContextValue {
  databaseBusy: boolean;
  setDatabaseBusy: (busy: boolean) => void;
}

const DatabaseContext = createContext<DatabaseContextValue | undefined>(undefined);

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [databaseBusy, setDatabaseBusy] = useState(false);

  return (
    <DatabaseContext.Provider
      value={{
        databaseBusy,
        setDatabaseBusy,
      }}
    >
      {children}
    </DatabaseContext.Provider>
  );
}

export function useDatabaseState() {
  const context = useContext(DatabaseContext);
  if (!context) {
    throw new Error('useDatabaseState debe usarse dentro de DatabaseProvider');
  }
  return context;
}
