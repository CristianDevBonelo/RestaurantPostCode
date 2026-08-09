import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MobileTab, OperationalActor, Screen } from './types';
import { useAuth } from './auth';

const STORAGE_KEY = 'pos-navigation-context';

interface NavigationSnapshot {
  screen: Screen;
  actor: OperationalActor;
  mobileTab: MobileTab;
}

interface NavigationContextValue {
  screen: Screen;
  actor: OperationalActor;
  mobileTab: MobileTab;
  setScreen: (screen: Screen) => void;
  setMobileTab: (tab: MobileTab) => void;
}

const DEFAULT_NAVIGATION: NavigationSnapshot = {
  screen: 'pos',
  actor: 'administrador',
  mobileTab: 'menu',
};

const VALID_SCREENS: Screen[] = ['pos', 'tables', 'kitchen', 'reports', 'design-system', 'mobile', 'settings'];
const VALID_ACTORS: OperationalActor[] = ['administrador', 'mesero', 'cocina', 'cajero'];
const VALID_MOBILE_TABS: MobileTab[] = ['menu', 'tables', 'orders', 'profile'];

const SCREEN_PER_ROLE: Record<OperationalActor, Screen[]> = {
  administrador: ['pos', 'tables', 'kitchen', 'reports', 'settings', 'design-system', 'mobile'],
  mesero: ['pos', 'tables', 'kitchen', 'mobile'],
  cocina: ['kitchen'],
  cajero: ['pos', 'tables', 'reports'],
  contador: ['reports'],
};

function isScreen(value: string | null | undefined): value is Screen {
  return VALID_SCREENS.includes(value as Screen);
}

function isActor(value: string | null | undefined): value is OperationalActor {
  return VALID_ACTORS.includes(value as OperationalActor);
}

function isMobileTab(value: string | null | undefined): value is MobileTab {
  return VALID_MOBILE_TABS.includes(value as MobileTab);
}

function readNavigationSnapshot(): NavigationSnapshot {
  if (typeof window === 'undefined') {
    return DEFAULT_NAVIGATION;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_NAVIGATION;
    }

    const parsed = JSON.parse(raw) as Partial<NavigationSnapshot>;
    return {
      screen: isScreen(parsed.screen) ? parsed.screen : DEFAULT_NAVIGATION.screen,
      actor: isActor(parsed.actor) ? parsed.actor : DEFAULT_NAVIGATION.actor,
      mobileTab: isMobileTab(parsed.mobileTab) ? parsed.mobileTab : DEFAULT_NAVIGATION.mobileTab,
    };
  } catch {
    return DEFAULT_NAVIGATION;
  }
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const { actor } = useAuth();
  const [snapshot, setSnapshot] = useState<NavigationSnapshot>(readNavigationSnapshot);

  const allowedScreens = SCREEN_PER_ROLE[actor];

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }, [snapshot]);

  useEffect(() => {
    if (!allowedScreens.includes(snapshot.screen)) {
      setSnapshot((prev) => ({ ...prev, screen: allowedScreens[0] }));
    }
  }, [actor, allowedScreens, snapshot.screen]);

  const value = useMemo<NavigationContextValue>(() => ({
    screen: allowedScreens.includes(snapshot.screen) ? snapshot.screen : allowedScreens[0],
    actor,
    mobileTab: snapshot.mobileTab,
    setScreen: (screen) => {
      if (!allowedScreens.includes(screen)) {
        return;
      }
      setSnapshot((prev) => ({ ...prev, screen }));
    },
    setMobileTab: (mobileTab) => setSnapshot((prev) => ({ ...prev, mobileTab })),
  }), [actor, allowedScreens, snapshot]);

  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useNavigation() {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used inside NavigationProvider');
  }
  return context;
}