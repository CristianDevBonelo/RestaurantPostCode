import type { Screen } from './types';

const UI_SCALE_STORAGE_KEY = 'resto-pos-ui-scale-v1';
const UI_SCALE_EVENT = 'pos-ui-scale-changed';

const UI_SCREENS: Screen[] = ['pos', 'tables', 'kitchen', 'reports', 'settings', 'design-system', 'mobile'];
const DEFAULT_SCALE_PERCENT = 95;

export type UiScaleConfig = Record<Screen, number>;

function clampScale(value: number) {
  if (!Number.isFinite(value)) {
    return DEFAULT_SCALE_PERCENT;
  }

  return Math.min(110, Math.max(70, Math.round(value)));
}

export function createDefaultUiScaleConfig(): UiScaleConfig {
  return {
    pos: DEFAULT_SCALE_PERCENT,
    tables: DEFAULT_SCALE_PERCENT,
    kitchen: DEFAULT_SCALE_PERCENT,
    reports: DEFAULT_SCALE_PERCENT,
    settings: DEFAULT_SCALE_PERCENT,
    'design-system': DEFAULT_SCALE_PERCENT,
    mobile: DEFAULT_SCALE_PERCENT,
  };
}

export function readUiScaleConfig(): UiScaleConfig {
  const defaults = createDefaultUiScaleConfig();
  if (typeof window === 'undefined') {
    return defaults;
  }

  try {
    const raw = window.localStorage.getItem(UI_SCALE_STORAGE_KEY);
    if (!raw) {
      return defaults;
    }

    const parsed = JSON.parse(raw) as Partial<Record<Screen, unknown>>;
    const next: UiScaleConfig = { ...defaults };

    for (const screen of UI_SCREENS) {
      const value = parsed?.[screen];
      if (typeof value === 'number') {
        next[screen] = clampScale(value);
      }
    }

    return next;
  } catch {
    return defaults;
  }
}

export function saveUiScaleConfig(input: UiScaleConfig) {
  if (typeof window === 'undefined') {
    return;
  }

  const normalized = { ...createDefaultUiScaleConfig() };
  for (const screen of UI_SCREENS) {
    normalized[screen] = clampScale(input[screen]);
  }

  window.localStorage.setItem(UI_SCALE_STORAGE_KEY, JSON.stringify(normalized));
  window.dispatchEvent(new Event(UI_SCALE_EVENT));
}

export function subscribeUiScaleChanges(onChange: () => void) {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === UI_SCALE_STORAGE_KEY) {
      onChange();
    }
  };

  const handleLocalEvent = () => onChange();

  window.addEventListener('storage', handleStorage);
  window.addEventListener(UI_SCALE_EVENT, handleLocalEvent);

  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(UI_SCALE_EVENT, handleLocalEvent);
  };
}
