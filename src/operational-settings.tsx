import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchOperationalSettings, saveOperationalSettings } from './operational-settings-api';
import { useNotifications } from './notifications';
import type { OperationalSettings } from './types';

const FALLBACK_SETTINGS: OperationalSettings = {
  restaurantName: 'Ristorante Bella Italia',
  currencyCode: 'COP',
  vatRate: 0,
  servingFeeRate: 0.10,
  flatFeePerGuest: 5000,
  autoCloseAccounts: false,
  printReceipts: true,
};

interface OperationalSettingsContextValue {
  settings: OperationalSettings;
  isLoading: boolean;
  isSaving: boolean;
  backendMessage: string | null;
  usingFallbackData: boolean;
  saveSettings: (input: OperationalSettings) => Promise<{ ok: boolean; message: string }>;
  refreshSettings: () => Promise<void>;
}

const OperationalSettingsContext = createContext<OperationalSettingsContextValue | null>(null);

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return 'No se pudo sincronizar la configuración operativa con la base local.';
}

export function OperationalSettingsProvider({ children }: { children: ReactNode }) {
  const { notifyResult } = useNotifications();
  const [settings, setSettings] = useState<OperationalSettings>(FALLBACK_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [backendMessage, setBackendMessage] = useState<string | null>(null);
  const [usingFallbackData, setUsingFallbackData] = useState(false);

  const refreshSettings = async () => {
    try {
      const nextSettings = await fetchOperationalSettings();
      setSettings(nextSettings);
      setBackendMessage(null);
      setUsingFallbackData(false);
    } catch (error) {
      setSettings(FALLBACK_SETTINGS);
      setBackendMessage(getErrorMessage(error));
      setUsingFallbackData(true);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      setIsLoading(true);
      try {
        const nextSettings = await fetchOperationalSettings();
        if (!cancelled) {
          setSettings(nextSettings);
          setBackendMessage(null);
          setUsingFallbackData(false);
        }
      } catch (error) {
        if (!cancelled) {
          setSettings(FALLBACK_SETTINGS);
          setBackendMessage(getErrorMessage(error));
          setUsingFallbackData(true);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<OperationalSettingsContextValue>(() => ({
    settings,
    isLoading,
    isSaving,
    backendMessage,
    usingFallbackData,
    saveSettings: async (input) => {
      setIsSaving(true);
      try {
        const persisted = await saveOperationalSettings(input);
        setSettings(persisted);
        setBackendMessage(null);
        setUsingFallbackData(false);
        const result = { ok: true, message: 'Configuración guardada correctamente.' };
        notifyResult(result, { successTitle: 'Configuración guardada' });
        return result;
      } catch (error) {
        const message = getErrorMessage(error);
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error de configuración' });
        return result;
      } finally {
        setIsSaving(false);
      }
    },
    refreshSettings,
  }), [backendMessage, isLoading, isSaving, settings, usingFallbackData]);

  return <OperationalSettingsContext.Provider value={value}>{children}</OperationalSettingsContext.Provider>;
}

export function useOperationalSettings() {
  const context = useContext(OperationalSettingsContext);
  if (!context) {
    throw new Error('useOperationalSettings must be used inside OperationalSettingsProvider');
  }
  return context;
}