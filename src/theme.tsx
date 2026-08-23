import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchDesignTheme, saveDesignTheme, subscribeToThemeEvents } from './theme-api';
import { useNotifications } from './notifications';
import type { DesignThemeConfig, ThemeMode, ThemeVars } from './types';

const STORAGE_KEY = 'resto-pos-design-theme';
const STORAGE_META_KEY = 'resto-pos-design-theme-meta';

const LIGHT_THEME: ThemeVars = {
  '--bg-base': '#F5F3EF',
  '--bg-surface': '#FFFFFF',
  '--bg-card': '#EDEAE4',
  '--bg-sidebar': '#E8E5DF',
  '--bg-input': '#FFFFFF',
  '--bg-overlay': 'rgba(0,0,0,0.42)',
  '--bg-hover': 'rgba(0,0,0,0.04)',
  '--accent': '#C9963A',
  '--accent-hover': '#B8842E',
  '--accent-subtle': 'rgba(201,150,58,0.12)',
  '--accent-fg': '#FFFFFF',
  '--text-primary': '#0F0F0F',
  '--text-secondary': '#4A4A4A',
  '--text-muted': '#888888',
  '--text-disabled': '#BBBBBB',
  '--text-on-accent': '#FFFFFF',
  '--border': '#DDDAD4',
  '--border-strong': '#C8C5BF',
  '--border-focus': '#C9963A',
  '--success': '#2E7D52',
  '--success-bg': '#EBF6F0',
  '--warning': '#A05F00',
  '--warning-bg': '#FFF4DE',
  '--error': '#C0392B',
  '--error-bg': '#FDEDEC',
  '--info': '#1A6EBD',
  '--info-bg': '#E8F2FD',
  '--status-available': '#2E7D52',
  '--status-occupied': '#C9963A',
  '--status-reserved': '#1A6EBD',
  '--status-cleaning': '#888888',
  '--font-display': "'DM Sans', system-ui, sans-serif",
  '--font-body': "'Inter', system-ui, sans-serif",
  '--font-mono': "'DM Mono', 'Courier New', monospace",
  '--text-2xs': '0.625rem',
  '--text-xs': '0.6875rem',
  '--text-sm': '0.8125rem',
  '--text-base': '0.9375rem',
  '--text-lg': '1.0625rem',
  '--text-xl': '1.25rem',
  '--text-2xl': '1.5rem',
  '--text-3xl': '1.875rem',
  '--text-4xl': '2.375rem',
  '--leading-tight': '1.2',
  '--leading-snug': '1.375',
  '--leading-normal': '1.5',
  '--leading-relaxed': '1.65',
  '--radius-xs': '4px',
  '--radius-sm': '8px',
  '--radius-md': '12px',
  '--radius-lg': '16px',
  '--radius-xl': '24px',
  '--radius-full': '9999px',
  '--button-radius': '10px',
  '--button-font-weight': '500',
  '--button-letter-spacing': '0em',
  '--button-text-transform': 'none',
  '--button-shadow': 'none',
  '--shadow-xs': '0 1px 2px rgba(0,0,0,0.05)',
  '--shadow-sm': '0 1px 4px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.05)',
  '--shadow-md': '0 4px 12px rgba(0,0,0,0.10), 0 2px 4px rgba(0,0,0,0.06)',
  '--shadow-lg': '0 8px 24px rgba(0,0,0,0.12), 0 4px 8px rgba(0,0,0,0.07)',
  '--shadow-xl': '0 20px 48px rgba(0,0,0,0.15)',
  '--sidebar-w': '60px',
  '--topbar-h': '56px',
  '--order-panel-w': '316px',
  '--grid-gap': '16px',
  '--grid-gap-sm': '8px',
  '--grid-gap-lg': '24px',
};

const DARK_THEME: ThemeVars = {
  '--bg-base': '#0D0D0D',
  '--bg-surface': '#161616',
  '--bg-card': '#1E1E1E',
  '--bg-sidebar': '#111111',
  '--bg-input': '#1A1A1A',
  '--bg-overlay': 'rgba(0,0,0,0.72)',
  '--bg-hover': 'rgba(255,255,255,0.04)',
  '--accent': '#D4A843',
  '--accent-hover': '#E8BC5A',
  '--accent-subtle': 'rgba(212,168,67,0.15)',
  '--accent-fg': '#111111',
  '--text-primary': '#F0F0F0',
  '--text-secondary': '#A0A0A0',
  '--text-muted': '#5A5A5A',
  '--text-disabled': '#333333',
  '--text-on-accent': '#111111',
  '--border': '#242424',
  '--border-strong': '#363636',
  '--border-focus': '#D4A843',
  '--success': '#4CAF50',
  '--success-bg': '#132218',
  '--warning': '#FF9800',
  '--warning-bg': '#251800',
  '--error': '#F44336',
  '--error-bg': '#220E0E',
  '--info': '#42A5F5',
  '--info-bg': '#081A28',
  '--status-available': '#4CAF50',
  '--status-occupied': '#D4A843',
  '--status-reserved': '#42A5F5',
  '--status-cleaning': '#7A7A7A',
  '--font-display': "'DM Sans', system-ui, sans-serif",
  '--font-body': "'Inter', system-ui, sans-serif",
  '--font-mono': "'DM Mono', 'Courier New', monospace",
  '--text-2xs': '0.625rem',
  '--text-xs': '0.6875rem',
  '--text-sm': '0.8125rem',
  '--text-base': '0.9375rem',
  '--text-lg': '1.0625rem',
  '--text-xl': '1.25rem',
  '--text-2xl': '1.5rem',
  '--text-3xl': '1.875rem',
  '--text-4xl': '2.375rem',
  '--leading-tight': '1.2',
  '--leading-snug': '1.375',
  '--leading-normal': '1.5',
  '--leading-relaxed': '1.65',
  '--radius-xs': '4px',
  '--radius-sm': '8px',
  '--radius-md': '12px',
  '--radius-lg': '16px',
  '--radius-xl': '24px',
  '--radius-full': '9999px',
  '--button-radius': '10px',
  '--button-font-weight': '500',
  '--button-letter-spacing': '0em',
  '--button-text-transform': 'none',
  '--button-shadow': 'none',
  '--shadow-xs': '0 1px 2px rgba(0,0,0,0.45)',
  '--shadow-sm': '0 1px 4px rgba(0,0,0,0.55), 0 1px 2px rgba(0,0,0,0.40)',
  '--shadow-md': '0 4px 12px rgba(0,0,0,0.65), 0 2px 4px rgba(0,0,0,0.45)',
  '--shadow-lg': '0 8px 24px rgba(0,0,0,0.75), 0 4px 8px rgba(0,0,0,0.55)',
  '--shadow-xl': '0 20px 48px rgba(0,0,0,0.85)',
  '--sidebar-w': '60px',
  '--topbar-h': '56px',
  '--order-panel-w': '316px',
  '--grid-gap': '16px',
  '--grid-gap-sm': '8px',
  '--grid-gap-lg': '24px',
};

const DEFAULT_THEME: DesignThemeConfig = {
  mode: 'light',
  light: LIGHT_THEME,
  dark: DARK_THEME,
};

const FONT_OPTIONS = {
  display: [
    { label: 'DM Sans', value: "'DM Sans', system-ui, sans-serif" },
    { label: 'Inter', value: "'Inter', system-ui, sans-serif" },
    { label: 'Georgia', value: "Georgia, 'Times New Roman', serif" },
  ],
  body: [
    { label: 'Inter', value: "'Inter', system-ui, sans-serif" },
    { label: 'DM Sans', value: "'DM Sans', system-ui, sans-serif" },
    { label: 'System UI', value: 'system-ui, sans-serif' },
  ],
  mono: [
    { label: 'DM Mono', value: "'DM Mono', 'Courier New', monospace" },
    { label: 'Courier New', value: "'Courier New', monospace" },
    { label: 'Monospace', value: 'monospace' },
  ],
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function mergeThemeVars(defaults: ThemeVars, incoming: unknown): ThemeVars {
  if (!isObject(incoming)) {
    return { ...defaults };
  }

  const merged = { ...defaults };
  for (const [key, value] of Object.entries(incoming)) {
    if (typeof value === 'string' && key in defaults) {
      merged[key] = value;
    }
  }

  return merged;
}

function loadStoredTheme(): DesignThemeConfig {
  if (typeof window === 'undefined') {
    return DEFAULT_THEME;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_THEME;
    }

    const parsed = JSON.parse(raw) as unknown;
    if (!isObject(parsed)) {
      return DEFAULT_THEME;
    }

    return {
      mode: parsed.mode === 'dark' ? 'dark' : 'light',
      light: mergeThemeVars(LIGHT_THEME, parsed.light),
      dark: mergeThemeVars(DARK_THEME, parsed.dark),
    };
  } catch {
    return DEFAULT_THEME;
  }
}

function loadThemeMeta() {
  if (typeof window === 'undefined') {
    return { dirty: false };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_META_KEY);
    if (!raw) {
      return { dirty: false };
    }

    const parsed = JSON.parse(raw) as { dirty?: unknown };
    return { dirty: Boolean(parsed?.dirty) };
  } catch {
    return { dirty: false };
  }
}

function persistTheme(config: DesignThemeConfig) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

function persistThemeMeta(meta: { dirty: boolean }) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(STORAGE_META_KEY, JSON.stringify(meta));
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return 'No se pudo sincronizar el sistema de diseño con la base local.';
}

function hexToRgb(hex: string) {
  const normalized = hex.replace('#', '');
  const safe = normalized.length === 3
    ? normalized.split('').map((char) => char + char).join('')
    : normalized;

  const int = Number.parseInt(safe, 16);
  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255,
  };
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function shiftHex(hex: string, amount: number) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(r + amount, g + amount, b + amount);
}

function toSubtle(hex: string, alpha: number) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function getContrastText(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#111111' : '#FFFFFF';
}

interface ThemeContextValue {
  config: DesignThemeConfig;
  mode: ThemeMode;
  vars: ThemeVars;
  fontOptions: typeof FONT_OPTIONS;
  isLoading: boolean;
  isSaving: boolean;
  backendMessage: string | null;
  usingFallbackData: boolean;
  setMode: (mode: ThemeMode) => void;
  updateVar: (name: string, value: string, options?: { deriveAccent?: boolean }) => void;
  resetMode: (mode?: ThemeMode) => void;
  resetAll: () => void;
  saveTheme: () => Promise<{ ok: boolean; message: string }>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyThemeToDocument(mode: ThemeMode, vars: ThemeVars) {
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { notify, notifyResult } = useNotifications();
  const [config, setConfig] = useState<DesignThemeConfig>(() => loadStoredTheme());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [backendMessage, setBackendMessage] = useState<string | null>(null);
  const [usingFallbackData, setUsingFallbackData] = useState(false);
  const [hasLocalDraft, setHasLocalDraft] = useState(() => loadThemeMeta().dirty);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      setIsLoading(true);
      try {
        const persisted = await fetchDesignTheme();
        if (!cancelled) {
          const localDraft = loadStoredTheme();
          const localMeta = loadThemeMeta();
          if (localMeta.dirty) {
            setConfig(localDraft);
            persistTheme(localDraft);
            setBackendMessage('Se restauró tu borrador local de tema. Guarda los cambios si quieres llevarlos a SQLite.');
            setHasLocalDraft(true);
          } else {
            setConfig(persisted);
            persistTheme(persisted);
            persistThemeMeta({ dirty: false });
            setBackendMessage(null);
            setHasLocalDraft(false);
          }
          setUsingFallbackData(false);
        }
      } catch (error) {
        if (!cancelled) {
          setConfig(loadStoredTheme());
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

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const source = subscribeToThemeEvents((event) => {
      if (event.type !== 'design-theme-updated') {
        return;
      }

      void (async () => {
        try {
          if (loadThemeMeta().dirty) {
            return;
          }

          const persisted = await fetchDesignTheme();
          setConfig((current) => JSON.stringify(current) === JSON.stringify(persisted) ? current : persisted);
          persistTheme(persisted);
          persistThemeMeta({ dirty: false });
          setBackendMessage(null);
          setHasLocalDraft(false);
          setUsingFallbackData(false);
        } catch (error) {
          setBackendMessage(getErrorMessage(error));
        }
      })();
    });

    return () => {
      source.close();
    };
  }, []);

  useEffect(() => {
    const currentVars = config.mode === 'dark' ? config.dark : config.light;
    applyThemeToDocument(config.mode, currentVars);
    persistTheme(config);
  }, [config]);

  const value = useMemo<ThemeContextValue>(() => {
    const vars = config.mode === 'dark' ? config.dark : config.light;

    return {
      config,
      mode: config.mode,
      vars,
      fontOptions: FONT_OPTIONS,
      isLoading,
      isSaving,
      backendMessage,
      usingFallbackData,
      setMode: (mode) => {
        setConfig((prev) => {
          const nextConfig = { ...prev, mode };
          persistTheme(nextConfig);
          persistThemeMeta({ dirty: false });
          setHasLocalDraft(false);
          setIsSaving(true);

          void saveDesignTheme(nextConfig)
            .then((persisted) => {
              setConfig(persisted);
              persistTheme(persisted);
              persistThemeMeta({ dirty: false });
              setBackendMessage(null);
              setUsingFallbackData(false);
              setHasLocalDraft(false);
              notify('success', 'Modo visual actualizado y sincronizado con SQLite.', { title: 'Tema aplicado' });
            })
            .catch((error) => {
              persistThemeMeta({ dirty: true });
              const message = getErrorMessage(error);
              setBackendMessage(message);
              setHasLocalDraft(true);
              notify('error', message, { title: 'Error al aplicar tema' });
            })
            .finally(() => {
              setIsSaving(false);
            });

          return nextConfig;
        });
      },
      updateVar: (name, value, options) => {
        setConfig((prev) => {
          const target = prev.mode;
          const nextModeVars = {
            ...(target === 'dark' ? prev.dark : prev.light),
            [name]: value,
          };

          if (options?.deriveAccent && name === '--accent' && /^#[0-9A-F]{6}$/i.test(value)) {
            nextModeVars['--accent-hover'] = shiftHex(value, target === 'dark' ? 20 : -18);
            nextModeVars['--accent-subtle'] = toSubtle(value, target === 'dark' ? 0.15 : 0.12);
            nextModeVars['--border-focus'] = value;
            nextModeVars['--accent-fg'] = getContrastText(value);
            nextModeVars['--status-occupied'] = value;
          }

          persistThemeMeta({ dirty: true });
          setHasLocalDraft(true);

          return target === 'dark'
            ? { ...prev, dark: nextModeVars }
            : { ...prev, light: nextModeVars };
        });
      },
      resetMode: (mode) => {
        setConfig((prev) => {
          const target = mode ?? prev.mode;
          persistThemeMeta({ dirty: true });
          setHasLocalDraft(true);
          notify('info', `Se restauraron los valores base del modo ${target === 'dark' ? 'oscuro' : 'claro'}. Guarda para persistir el cambio.`, { title: 'Preset restaurado' });
          return target === 'dark'
            ? { ...prev, dark: { ...DARK_THEME } }
            : { ...prev, light: { ...LIGHT_THEME } };
        });
      },
      resetAll: () => {
        persistThemeMeta({ dirty: true });
        setHasLocalDraft(true);
        setConfig(DEFAULT_THEME);
        notify('info', 'Se restauró el sistema de diseño completo. Guarda para persistirlo en SQLite.', { title: 'Tema restaurado' });
      },
      saveTheme: async () => {
        setIsSaving(true);
        try {
          const persisted = await saveDesignTheme(config);
          setConfig(persisted);
          persistTheme(persisted);
          persistThemeMeta({ dirty: false });
          setBackendMessage(null);
          setUsingFallbackData(false);
          setHasLocalDraft(false);
          const result = { ok: true, message: 'Cambios del sistema de diseño guardados correctamente.' };
          notifyResult(result, { successTitle: 'Tema guardado' });
          return result;
        } catch (error) {
          const message = getErrorMessage(error);
          setBackendMessage(message);
          persistTheme(config);
          persistThemeMeta({ dirty: true });
          setHasLocalDraft(true);
          const result = { ok: false, message };
          notifyResult(result, { errorTitle: 'Error del sistema de diseño' });
          return result;
        } finally {
          setIsSaving(false);
        }
      },
    };
  }, [backendMessage, config, hasLocalDraft, isLoading, isSaving, usingFallbackData]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return context;
}