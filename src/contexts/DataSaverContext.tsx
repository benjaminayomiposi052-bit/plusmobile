import { createContext, useCallback, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "plus:data-saver";

interface DataSaverContextValue {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

const DataSaverContext = createContext<DataSaverContextValue | null>(null);

const readInitialValue = () => {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(STORAGE_KEY) === "true";
};

export const DataSaverProvider = ({ children }: { children: React.ReactNode }) => {
  const [enabled, setEnabledState] = useState(readInitialValue);

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    window.localStorage.setItem(STORAGE_KEY, String(next));
  }, []);

  useEffect(() => {
    const syncFromOtherTab = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setEnabledState(event.newValue === "true");
    };
    window.addEventListener("storage", syncFromOtherTab);
    return () => window.removeEventListener("storage", syncFromOtherTab);
  }, []);

  return (
    <DataSaverContext.Provider value={{ enabled, setEnabled }}>
      {children}
    </DataSaverContext.Provider>
  );
};

export const useDataSaver = () => {
  const value = useContext(DataSaverContext);
  if (!value) throw new Error("useDataSaver must be used inside DataSaverProvider");
  return value;
};