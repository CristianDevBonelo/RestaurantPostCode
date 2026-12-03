import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchDesignTheme, saveDesignTheme, subscribeToThemeEvents } from './theme-api';
import { useNotifications } from './notifications';
import type { DesignThemeConfig, ThemeMode, ThemeVars } from './types';

const STORAGE_KEY = 'resto-pos-design-theme';
const STORAGE_META_KEY = 'resto-pos-design-theme-meta';

const LIGHT_THEME: ThemeVars = {
  '--bg-base': '#F6F8FC',
  '--bg-surface': 'rgba(255,255,255,.72)',
  '--bg-card': 'rgba(10,20,40,.035)',
  '--bg-sidebar': 'rgba(246,248,252,.82)',
  '--bg-input': 'rgba(255,255,255,.7)',
  '--bg-overlay': 'rgba(10,20,40,.38)',
  '--bg-hover': 'rgba(10,20,40,.035)',
  '--accent': '#1668D9',
  '--accent-hover': '#0F55B8',
  '--accent-subtle': 'rgba(22,104,217,.1)',
  '--accent-ring': 'rgba(22,104,217,.3)',
  '--accent-fg': '#0B0D12',
  '--text-primary': '#0B0D12',
  '--text-secondary': 'rgba(11,13,18,.8)',
  '--text-muted': 'rgba(11,13,18,.6)',
  '--text-disabled': 'rgba(11,13,18,.4)',
  '--text-on-accent': '#0B0D12',
  '--border': 'rgba(11,13,18,.12)',
  '--border-strong': 'rgba(11,13,18,.2)',
  '--border-focus': '#1668D9',
  '--success': '#0F9D63',
  '--success-bg': 'rgba(15,157,99,.1)',
  '--warning': '#B7791F',
  '--warning-bg': 'rgba(183,121,31,.12)',
  '--error': '#D92D34',
  '--error-bg': 'rgba(217,45,52,.09)',
  '--info': '#1668D9',
  '--info-bg': 'rgba(22,104,217,.1)',
  '--status-available': '#0F9D63',
  '--status-occupied': '#B7791F',
  '--status-reserved': '#1668D9',
  '--status-cleaning': 'rgba(11,13,18,.6)',
  '--font-display': "'Geist', 'Segoe UI', system-ui, sans-serif",
  '--font-body': "'Geist', 'Segoe UI', system-ui, sans-serif",
  '--font-mono': "'Geist Mono', 'Cascadia Code', Consolas, monospace",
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
  '--radius-xl': '20px',
  '--radius-full': '9999px',
  '--button-radius': '11px',
  '--button-font-weight': '500',
  '--button-letter-spacing': '0em',
  '--button-text-transform': 'none',
  '--button-shadow': 'none',
  '--input-radius': '11px',
  '--input-border-width': '1px',
  '--input-padding-y': '0.55rem',
  '--input-padding-x': '0.8rem',
  '--badge-radius': '7px',
  '--badge-font-weight': '500',
  '--badge-letter-spacing': '0em',
  '--card-radius': '16px',
  '--card-border-width': '1px',
  '--card-shadow': 'none',
  '--shadow-xs': '0 1px 2px rgba(20,40,80,.05)',
  '--shadow-sm': '0 8px 24px rgba(20,40,80,.08)',
  '--shadow-md': '0 16px 40px rgba(20,40,80,.12)',
  '--shadow-lg': '0 24px 60px -16px rgba(20,40,80,.28), 0 0 0 1px rgba(11,13,18,.06)',
  '--shadow-xl': '0 24px 60px -16px rgba(20,40,80,.28), 0 0 0 1px rgba(11,13,18,.06)',
  '--sidebar-w': '252px',
  '--topbar-h': '64px',
  '--order-panel-w': '316px',
  '--grid-gap': '16px',
  '--grid-gap-sm': '8px',
  '--grid-gap-lg': '24px',
};

const DARK_THEME: ThemeVars = {
  '--bg-base': '#050506',
  '--bg-surface': 'rgba(16,16,18,.72)',
  '--bg-card': 'rgba(255,255,255,.035)',
  '--bg-sidebar': 'rgba(5,5,6,.78)',
  '--bg-input': 'rgba(0,0,0,.35)',
  '--bg-overlay': 'rgba(0,0,0,.6)',
  '--bg-hover': 'rgba(255,255,255,.035)',
  '--accent': '#3D9BFF',
  '--accent-hover': '#1F7FF0',
  '--accent-subtle': 'rgba(61,155,255,.13)',
  '--accent-ring': 'rgba(61,155,255,.32)',
  '--accent-fg': '#F6F6F7',
  '--text-primary': '#F6F6F7',
  '--text-secondary': 'rgba(255,255,255,.78)',
  '--text-muted': 'rgba(255,255,255,.52)',
  '--text-disabled': 'rgba(255,255,255,.32)',
  '--text-on-accent': '#F6F6F7',
  '--border': 'rgba(255,255,255,.10)',
  '--border-strong': 'rgba(255,255,255,.18)',
  '--border-focus': '#3D9BFF',
  '--success': '#4ADE9F',
  '--success-bg': 'rgba(74,222,159,.12)',
  '--warning': '#FBBF24',
  '--warning-bg': 'rgba(251,191,36,.12)',
  '--error': '#FF5A5F',
  '--error-bg': 'rgba(255,90,95,.13)',
  '--info': '#3D9BFF',
  '--info-bg': 'rgba(61,155,255,.13)',
  '--status-available': '#4ADE9F',
  '--status-occupied': '#FBBF24',
  '--status-reserved': '#3D9BFF',
  '--status-cleaning': 'rgba(255,255,255,.52)',
  '--font-display': "'Geist', 'Segoe UI', system-ui, sans-serif",
  '--font-body': "'Geist', 'Segoe UI', system-ui, sans-serif",
  '--font-mono': "'Geist Mono', 'Cascadia Code', Consolas, monospace",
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
  '--radius-xl': '20px',
  '--radius-full': '9999px',
  '--button-radius': '11px',
  '--button-font-weight': '500',
  '--button-letter-spacing': '0em',
  '--button-text-transform': 'none',
  '--button-shadow': 'none',
  '--input-radius': '11px',
  '--input-border-width': '1px',
  '--input-padding-y': '0.55rem',
  '--input-padding-x': '0.8rem',
  '--badge-radius': '7px',
  '--badge-font-weight': '500',
  '--badge-letter-spacing': '0em',
  '--card-radius': '16px',
  '--card-border-width': '1px',
  '--card-shadow': 'none',
  '--shadow-xs': '0 1px 2px rgba(0,0,0,.25)',
  '--shadow-sm': '0 8px 24px rgba(0,0,0,.24)',
  '--shadow-md': '0 16px 40px rgba(0,0,0,.38)',
  '--shadow-lg': '0 24px 60px -12px rgba(0,0,0,.8), 0 0 0 1px rgba(255,255,255,.05)',
  '--shadow-xl': '0 24px 60px -12px rgba(0,0,0,.8), 0 0 0 1px rgba(255,255,255,.05)',
  '--sidebar-w': '252px',
  '--topbar-h': '64px',
  '--order-panel-w': '316px',
  '--grid-gap': '16px',
  '--grid-gap-sm': '8px',
  '--grid-gap-lg': '24px',
};

const DEFAULT_THEME: DesignThemeConfig = {
  mode: 'dark',
  light: LIGHT_THEME,
  dark: DARK_THEME,
};

const LEGACY_THEME_MARKERS = {
  light: {
    '--bg-base': '#F5F3EF',
    '--bg-surface': '#FFFFFF',
    '--font-display': "'DM Sans', system-ui, sans-serif",
  },
  dark: {
    '--bg-base': '#0D0D0D',
    '--bg-surface': '#161616',
    '--font-display': "'DM Sans', system-ui, sans-serif",
  },
};

function isLegacyTheme(config: DesignThemeConfig) {
  return (['light', 'dark'] as const).every((mode) =>
    Object.entries(LEGACY_THEME_MARKERS[mode]).every(([key, value]) => config[mode][key] === value),
  );
}

function upgradeLegacyTheme(config: DesignThemeConfig): DesignThemeConfig {
  return isLegacyTheme(config) ? DEFAULT_THEME : config;
}

const FONT_OPTIONS = {
  display: [
    { label: 'Geist', value: "'Geist', 'Segoe UI', system-ui, sans-serif" },
    { label: 'Geist Mono', value: "'Geist Mono', 'Cascadia Code', Consolas, monospace" },
    { label: 'Georgia', value: "Georgia, 'Times New Roman', serif" },
  ],
  body: [
    { label: 'Geist', value: "'Geist', 'Segoe UI', system-ui, sans-serif" },
    { label: 'Geist Mono', value: "'Geist Mono', 'Cascadia Code', Consolas, monospace" },
    { label: 'System UI', value: 'system-ui, sans-serif' },
  ],
  mono: [
    { label: 'Geist Mono', value: "'Geist Mono', 'Cascadia Code', Consolas, monospace" },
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

    return upgradeLegacyTheme({
      mode: parsed.mode === 'dark' ? 'dark' : 'light',
      light: mergeThemeVars(LIGHT_THEME, parsed.light),
      dark: mergeThemeVars(DARK_THEME, parsed.dark),
    });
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
  root.classList.toggle('light', mode === 'light');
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
        const persisted = upgradeLegacyTheme(await fetchDesignTheme());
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

          const persisted = upgradeLegacyTheme(await fetchDesignTheme());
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