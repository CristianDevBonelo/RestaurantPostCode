import { useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type { MobileTab, Screen } from './types';
import Sidebar from './components/Sidebar';
import POSScreen from './screens/POSScreen';
import TablesScreen from './screens/TablesScreen';
import KitchenScreen from './screens/KitchenScreen';
import ReportsScreen from './screens/ReportsScreen';
import SettingsScreen from './screens/SettingsScreen';
import DesignSystemScreen from './screens/DesignSystemScreen';
import MobileWaiterScreen from './screens/MobileWaiterScreen';
import { IconQR, IconBell, IconCheck, IconClock, IconKitchen, IconSettings, IconUsers, IconWarning, IconMenu, IconGrid, IconTable, IconReport, IconMobile, IconX } from './components/Icons';
import { Avatar, Badge, Button, Card, Input, Modal, Select } from './components/ui';
import { useNavigation } from './navigation';
import { useTheme } from './theme';
import { useOperations } from './operations';
import { useAuth } from './auth';
import { useNotifications } from './notifications';
import { clearStoredMobileApiBase, getStoredMobileApiBase, normalizeApiBase, probeApiBase, resolveApiBase, setStoredMobileApiBase, suggestLocalApiBase } from './api-base';
import { readUiScaleConfig, subscribeUiScaleChanges } from './ui-scale';
import { setCurrentNotificationActor } from './notification-sounds';
import QRCode from 'react-qr-code';

const NAV_STORAGE_KEY = 'pos-active-screen';

const AVAILABLE_SCREENS: Screen[] = ['pos', 'tables', 'kitchen', 'reports', 'settings', 'design-system', 'mobile'];

function isScreen(value: string | null | undefined): value is Screen {
  return AVAILABLE_SCREENS.includes(value as Screen);
}

function getScreenFromHash() {
  if (typeof window === 'undefined') {
    return null;
  }

  const normalizedHash = window.location.hash.replace(/^#\/?/, '').split('?')[0]?.trim();
  return isScreen(normalizedHash) ? normalizedHash : null;
}

function readPublicQrRoute() {
  if (typeof window === 'undefined') {
    return { isPublicQrRoute: false, screen: null as Screen | null };
  }

  const rawHash = window.location.hash.replace(/^#\/?/, '');
  const [screenPart = '', query = ''] = rawHash.split('?');
  const params = new URLSearchParams(query);
  return {
    screen: isScreen(screenPart) ? screenPart : null,
    isPublicQrRoute: screenPart === 'mobile' && params.get('entry') === 'qr',
  };
}

function getInitialScreen(): Screen {
  if (typeof window === 'undefined') {
    return 'pos';
  }

  const screenFromHash = getScreenFromHash();
  if (screenFromHash) {
    return screenFromHash;
  }

  const storedScreen = window.localStorage.getItem(NAV_STORAGE_KEY);
  return isScreen(storedScreen) ? storedScreen : 'pos';
}

const SCREEN_TITLES: Record<Screen, string> = {
  'pos':           'POS',
  'tables':        'Mesas',
  'kitchen':       'Cocina',
  'reports':       'Reportes',
  'settings':      'Configuración',
  'design-system': 'Sistema de Diseño',
  'mobile':        'Mesero Móvil',
};

const SCREEN_ICONS: Record<Screen, React.ReactNode> = {
  pos: <IconGrid size={18} />,
  tables: <IconTable size={18} />,
  kitchen: <IconKitchen size={18} />,
  reports: <IconReport size={18} />,
  settings: <IconSettings size={18} />,
  'design-system': <IconSettings size={18} />,
  mobile: <IconMobile size={18} />,
};

const ROLE_SCREENS: Record<string, Screen[]> = {
  administrador: ['pos', 'tables', 'kitchen', 'reports', 'settings', 'design-system', 'mobile'],
  cajero: ['pos', 'tables', 'reports'],
  mesero: ['tables', 'mobile'],
  cocina: ['kitchen'],
  contador: ['reports'],
};

const MOBILE_HOME_SCREEN: Record<string, Screen> = {
  administrador: 'pos',
  cajero: 'pos',
  mesero: 'tables',
  cocina: 'kitchen',
  contador: 'reports',
};

const FOOTER_NAV_PRIORITY: Screen[] = ['pos', 'tables', 'kitchen', 'reports', 'settings', 'mobile', 'design-system'];

function getFooterNavItems(roleScreens: Screen[], currentScreen: Screen) {
  const visibleScreens = roleScreens;

  if (visibleScreens.length <= 4) {
    return visibleScreens;
  }

  const prioritized = FOOTER_NAV_PRIORITY.filter((entry) => visibleScreens.includes(entry));
  const baseItems = prioritized.slice(0, 4);

  if (!baseItems.includes(currentScreen) && visibleScreens.includes(currentScreen)) {
    return [...baseItems.slice(0, 3), currentScreen];
  }

  return baseItems;
}

function useCompactShell() {
  const [compact, setCompact] = useState(() => {
    if (typeof window === 'undefined') {
      return false;
    }
    return Capacitor.isNativePlatform() || window.innerWidth < 1180;
  });

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const update = () => setCompact(Capacitor.isNativePlatform() || window.innerWidth < 1180);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return compact;
}

const NOTIFICATION_SEEN_STORAGE_KEY = 'pos-notifications-seen';

interface SeenNotificationsState {
  alerts: string[];
  readyOrders: string[];
  payableOrders: string[];
}

function readSeenNotificationsState(): SeenNotificationsState {
  if (typeof window === 'undefined') {
    return { alerts: [], readyOrders: [], payableOrders: [] };
  }

  try {
    const raw = window.localStorage.getItem(NOTIFICATION_SEEN_STORAGE_KEY);
    if (!raw) {
      return { alerts: [], readyOrders: [], payableOrders: [] };
    }

    const parsed = JSON.parse(raw) as Partial<SeenNotificationsState>;
    return {
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts.filter((value): value is string => typeof value === 'string') : [],
      readyOrders: Array.isArray(parsed.readyOrders) ? parsed.readyOrders.filter((value): value is string => typeof value === 'string') : [],
      payableOrders: Array.isArray(parsed.payableOrders) ? parsed.payableOrders.filter((value): value is string => typeof value === 'string') : [],
    };
  } catch {
    return { alerts: [], readyOrders: [], payableOrders: [] };
  }
}

function mergeSeenValues(current: string[], incoming: string[]) {
  return Array.from(new Set([...current, ...incoming.filter(Boolean)]));
}

function SessionGate() {
  const { activation, users, signIn, activate, isSigningIn, backendMessage, isLoading } = useAuth();
  const { notifyResult } = useNotifications();
  const [userId, setUserId] = useState('');
  const [pin, setPin] = useState('');
  const [activationCode, setActivationCode] = useState('');
  const [message, setMessage] = useState('Inicia sesión local con tu PIN operativo para cargar permisos y contexto del terminal.');
  const [apiBaseInput, setApiBaseInput] = useState(() => getStoredMobileApiBase() || suggestLocalApiBase());
  const [isTestingApi, setIsTestingApi] = useState(false);
  const hasBackendConnection = !isLoading && !backendMessage;

  useEffect(() => {
    if (!userId && users[0]?.id) {
      setUserId(users[0].id);
    }
  }, [userId, users]);

  const options = useMemo(() => users.map((user) => ({ value: user.id, label: `${user.name} · ${user.roleName}` })), [users]);

  const handleActivation = async () => {
    const result = await activate({ activationCode });
    setMessage(result.message);
    if (result.ok) {
      setActivationCode('');
    }
  };

  const handleSubmit = async () => {
    const result = await signIn({ userId, pin });
    setMessage(result.message);
    if (result.ok) {
      setPin('');
    }
  };

  const handleSaveApiBase = () => {
    try {
      const normalized = normalizeApiBase(apiBaseInput);
      if (!normalized) {
        throw new Error('Ingresa la IP o URL del nodo local. Ejemplo: 192.168.100.176 o http://192.168.100.176:3456/api');
      }

      setStoredMobileApiBase(normalized);
      notifyResult({ ok: true, message: `Nodo local guardado: ${normalized}` }, { successTitle: 'Conexión local configurada' });
      window.location.reload();
    } catch (error) {
      notifyResult({ ok: false, message: error instanceof Error ? error.message : 'No fue posible guardar la conexión local.' }, { errorTitle: 'Error de configuración local' });
    }
  };

  const handleResetApiBase = () => {
    clearStoredMobileApiBase();
    setApiBaseInput(suggestLocalApiBase());
    notifyResult({ ok: true, message: 'Se restauró la detección automática del nodo local.' }, { successTitle: 'Configuración restablecida' });
  };

  const handleTestApiBase = async () => {
    setIsTestingApi(true);
    try {
      const base = await probeApiBase(apiBaseInput);
      notifyResult({ ok: true, message: `Conexión exitosa con ${base}` }, { successTitle: 'Nodo local disponible' });
    } catch (error) {
      notifyResult({ ok: false, message: error instanceof Error ? error.message : 'No fue posible probar la conexión local.' }, { errorTitle: 'Conexión fallida' });
    } finally {
      setIsTestingApi(false);
    }
  };

  const staffCount = users.length;
  const systemStatusLabel = activation.activated ? 'Sistema activado' : 'Activación pendiente';
  const systemStatusTone = activation.activated ? 'var(--success)' : 'var(--warning)';
  const systemStatusBackground = activation.activated ? 'var(--success-bg)' : 'var(--warning-bg)';

  return (
    <div
      className="h-screen w-full overflow-y-auto px-4 py-4 sm:px-5 sm:py-5 md:px-8 md:py-8"
      style={{
        background: `radial-gradient(circle at top left, var(--accent-subtle) 0%, transparent 28%), radial-gradient(circle at bottom right, rgba(26,110,189,0.12) 0%, transparent 24%), var(--bg-base)`,
      }}
    >
      <div className="mx-auto flex min-h-full w-full max-w-6xl items-start">
        <div className="grid w-full gap-4 lg:grid-cols-[1.08fr_0.92fr] lg:gap-4 xl:gap-5">
          <Card className="order-1 w-full" padding="lg" style={{ boxShadow: 'var(--shadow-xl)', background: 'var(--bg-surface)' }}>
            <div className="space-y-4 sm:space-y-5 xl:space-y-6">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ background: 'var(--bg-card)', color: 'var(--text-secondary)' }}>
                  {activation.activated ? <IconUsers size={13} /> : <IconSettings size={13} />}
                  {activation.activated ? 'Inicio de sesión' : 'Registro del sistema'}
                </div>
                <div>
                  <h2 className="text-[22px] font-black leading-tight sm:text-[26px] xl:text-[28px]" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
                    {activation.activated ? 'Entrar al terminal operativo' : 'Activar el sistema en este nodo'}
                  </h2>
                  <p className="mt-2 text-[12px] leading-relaxed sm:text-[13px] xl:text-[14px]" style={{ color: 'var(--text-secondary)' }}>
                    {activation.activated
                      ? 'Selecciona el perfil autorizado y entra con tu PIN para cargar permisos reales de operación.'
                      : 'Valida el código entregado por el creador del sistema para habilitar este restaurante antes del primer acceso.'}
                  </p>
                </div>
              </div>

              <div className="rounded-[18px] border px-3.5 py-3.5 xl:px-4 xl:py-4" style={{ borderColor: backendMessage ? 'var(--warning)' : 'var(--border)', background: backendMessage ? 'var(--warning-bg)' : 'var(--bg-card)' }}>
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full xl:h-8 xl:w-8" style={{ background: backendMessage ? 'rgba(160,95,0,0.14)' : 'var(--accent-subtle)', color: backendMessage ? 'var(--warning)' : 'var(--accent)' }}>
                    {backendMessage ? <IconWarning size={14} /> : <IconCheck size={14} />}
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: backendMessage ? 'var(--warning)' : 'var(--text-muted)' }}>
                      {backendMessage ? 'Atención del sistema' : 'Estado actual'}
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed xl:text-[13px]" style={{ color: backendMessage ? 'var(--warning)' : 'var(--text-secondary)' }}>
                      {backendMessage ?? message}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3.5 rounded-[22px] border p-4 sm:p-4 lg:p-4.5 xl:space-y-4 xl:p-5" style={{ borderColor: 'var(--border)', background: 'linear-gradient(180deg, rgba(255,255,255,0.9) 0%, rgba(237,234,228,0.75) 100%)' }}>
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Conexión al backend principal</p>
                  <p className="mt-1 text-[12px] leading-relaxed xl:text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                    Primero conecta esta terminal al backend principal del restaurante. Puede ser el nodo local del local o un endpoint remoto seguro; después de eso se habilita activación o acceso operativo.
                  </p>
                </div>
                <Input
                  label="IP o URL del backend"
                  value={apiBaseInput}
                  onChange={(event) => setApiBaseInput(event.target.value)}
                  placeholder="192.168.100.176 o https://api.tu-dominio.com/api"
                  helper={`Base activa actual: ${resolveApiBase()}`}
                />
                <div className="grid gap-2 sm:grid-cols-3">
                  <Button variant="secondary" fullWidth onClick={() => { void handleTestApiBase(); }} loading={isTestingApi}>Probar conexión</Button>
                  <Button variant="primary" fullWidth onClick={handleSaveApiBase}>Guardar nodo</Button>
                  <Button variant="ghost" fullWidth onClick={handleResetApiBase} style={{ border: '1px solid var(--border)', borderColor: 'var(--border)' }}>Auto detectar</Button>
                </div>
              </div>

              <div className="space-y-3.5 rounded-[22px] border p-4 sm:p-4 lg:p-4.5 xl:space-y-4 xl:p-5" style={{ borderColor: 'var(--border)', background: 'linear-gradient(180deg, rgba(255,255,255,0.9) 0%, rgba(237,234,228,0.75) 100%)' }}>
                {!hasBackendConnection ? (
                  <>
                    <div className="rounded-[16px] border px-4 py-3.5" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--warning)' }}>Conexión requerida antes de activar</p>
                      <p className="mt-2 text-[12px] leading-relaxed xl:text-[13px]" style={{ color: 'var(--warning)' }}>
                        Mientras esta pantalla no logre hablar con la API local, no se debe activar ni iniciar sesión. Configura la IP arriba y prueba la conexión desde aquí mismo.
                      </p>
                    </div>
                    <Button variant="secondary" fullWidth onClick={() => window.location.reload()}>
                      Reintentar conexión
                    </Button>
                  </>
                ) : !activation.activated ? (
                  <>
                    <Input
                      label="Código de activación"
                      value={activationCode}
                      onChange={(event) => setActivationCode(event.target.value)}
                      placeholder="Ingresa el código del creador"
                      helper="Este paso se realiza una sola vez por nodo local antes del primer ingreso administrativo."
                    />
                    <Button variant="primary" fullWidth onClick={() => { void handleActivation(); }} loading={isSigningIn || isLoading}>
                      Activar sistema
                    </Button>
                  </>
                ) : (
                  <>
                    <Select
                      label="Usuario operativo"
                      value={userId}
                      onChange={setUserId}
                      options={options}
                    />
                    <Input
                      label="PIN operativo"
                      type="password"
                      value={pin}
                      onChange={(event) => setPin(event.target.value)}
                      placeholder="Ingresa tu PIN"
                      helper="Los permisos del usuario se validan tanto en la interfaz como en la API local del POS."
                    />
                    <Button variant="primary" fullWidth onClick={() => { void handleSubmit(); }} loading={isSigningIn || isLoading}>
                      Ingresar al terminal
                    </Button>
                  </>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[16px] border p-3.5 xl:p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>Seguridad local</p>
                  <p className="mt-2 text-[12px] leading-relaxed xl:text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                    Activación inicial, sesión por terminal y control de acceso por rol operativo.
                  </p>
                </div>
                <div className="rounded-[16px] border p-3.5 xl:p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>Modo de trabajo</p>
                  <p className="mt-2 text-[12px] leading-relaxed xl:text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                    Infraestructura local lista para administrar caja, mesas, cocina y reportes sin depender de Internet.
                  </p>
                </div>
              </div>
            </div>
          </Card>

          <Card padding="none" className="order-2 overflow-hidden" style={{ boxShadow: 'var(--shadow-xl)' }}>
            <div className="relative p-4.5 sm:p-5 md:p-6 xl:p-8" style={{ background: 'linear-gradient(145deg, var(--bg-surface) 0%, var(--bg-card) 100%)' }}>
              <div className="absolute right-0 top-0 h-36 w-36 rounded-full blur-3xl" style={{ background: 'var(--accent-subtle)' }} />
              <div className="absolute bottom-6 left-10 h-28 w-28 rounded-full blur-3xl" style={{ background: 'rgba(26,110,189,0.12)' }} />

              <div className="relative flex flex-col gap-4 sm:gap-5 xl:gap-6">
                <div className="space-y-4 xl:space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="inline-flex items-center gap-3 rounded-full px-3 py-2" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', maxWidth: '100%' }}>
                      <div className="flex h-9 w-9 items-center justify-center rounded-full xl:h-10 xl:w-10" style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
                        <IconKitchen size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: 'var(--text-muted)' }}>Nodo local</p>
                        <p className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>Resto POS Offline</p>
                      </div>
                    </div>
                    <div className="w-fit rounded-full px-3 py-1.5 text-[11px] font-semibold" style={{ background: systemStatusBackground, color: systemStatusTone }}>
                      {systemStatusLabel}
                    </div>
                  </div>

                  <div className="max-w-xl">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.24em]" style={{ color: 'var(--accent)' }}>Acceso operativo</p>
                    <h1 className="mt-2 text-[20px] font-black leading-[1.08] sm:text-[24px] md:text-[28px] xl:text-[38px]" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
                      Controla activación, sesión y permisos desde una sola entrada profesional.
                    </h1>
                    <p className="mt-2.5 max-w-lg text-[11px] leading-relaxed sm:text-[12px] xl:mt-3 xl:text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                      Esta terminal local coordina acceso administrativo, operación de mesas, cocina, caja y reportes con permisos cargados desde SQLite y validados por el backend.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {[
                      { icon: <IconSettings size={16} />, label: 'Activación local', value: activation.activated ? 'Validada' : 'Pendiente', tone: activation.activated ? 'var(--success)' : 'var(--warning)', bg: activation.activated ? 'var(--success-bg)' : 'var(--warning-bg)' },
                      { icon: <IconUsers size={16} />, label: 'Personal listo', value: `${staffCount} perfil${staffCount === 1 ? '' : 'es'}`, tone: 'var(--info)', bg: 'var(--info-bg)' },
                      { icon: <IconCheck size={16} />, label: 'Control operativo', value: 'Backend protegido', tone: 'var(--accent)', bg: 'var(--accent-subtle)' },
                    ].map((item) => (
                      <div key={item.label} className="rounded-[18px] border p-3 xl:p-3.5" style={{ borderColor: 'var(--border)', background: 'rgba(255,255,255,0.52)', backdropFilter: 'blur(6px)' }}>
                        <div className="mb-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full xl:mb-3 xl:h-9 xl:w-9" style={{ background: item.bg, color: item.tone }}>
                          {item.icon}
                        </div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>{item.label}</p>
                        <p className="mt-1 text-[14px] font-bold xl:mt-1.5 xl:text-[15px]" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{item.value}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    'La activación inicial habilita este restaurante y deja el nodo listo para operar offline.',
                    'Cada ingreso carga contexto operativo, rol efectivo y permisos de acción desde la base local.',
                  ].map((item) => (
                    <div key={item} className="rounded-[18px] border px-3.5 py-3 xl:px-4 xl:py-3.5" style={{ borderColor: 'var(--border)', background: 'rgba(255,255,255,0.58)' }}>
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                          <IconCheck size={13} />
                        </div>
                        <p className="text-[11px] leading-relaxed xl:text-[12px]" style={{ color: 'var(--text-secondary)' }}>{item}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { screen, setScreen, actor, mobileTab, setMobileTab } = useNavigation();
  const { session, signOut, can, updateProfile } = useAuth();
  const { notify } = useNotifications();
  const { mode, setMode } = useTheme();
  const { selectedTable, activeOrder, activeOrders, serviceAlerts, resolveAlert, selectTable, selectAccount, isSyncing } = useOperations();
  const dark = mode === 'dark';
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrMode, setQrMode] = useState<'menu' | 'waiter' | 'account'>('menu');
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileAvatarDraft, setProfileAvatarDraft] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [seenNotifications, setSeenNotifications] = useState<SeenNotificationsState>(readSeenNotificationsState);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [exitPromptOpen, setExitPromptOpen] = useState(false);
  const screenHistoryRef = useRef<Screen[]>([]);
  const skipHistoryRef = useRef(false);
  const lastScreenRef = useRef(screen);
  const lastBackPressRef = useRef(0);
  const signOutTouchHandledRef = useRef(false);
  const publicQrRoute = readPublicQrRoute();
  const isCompactShell = useCompactShell();
  const appVersion = import.meta.env.PACKAGE_VERSION ?? '1.0.12';
  const [uiScaleConfig, setUiScaleConfig] = useState(readUiScaleConfig);
  const roleScreens = ROLE_SCREENS[actor] ?? ['pos'];
  const mobileNavItems = getFooterNavItems(roleScreens, screen);
  const rootScreen = MOBILE_HOME_SCREEN[actor] ?? roleScreens[0] ?? 'pos';
  const compactMeseroNavItems = actor === 'mesero'
    ? [
      {
        id: 'tables',
        label: 'Mesas',
        icon: <IconTable size={18} />,
        active: screen === 'tables',
        onClick: () => setScreen('tables'),
      },
      {
        id: 'orders',
        label: 'Pedidos',
        icon: <IconClock size={18} />,
        active: screen === 'mobile' && mobileTab === 'orders',
        onClick: () => {
          setMobileTab('orders');
          setScreen('mobile');
        },
      },
      {
        id: 'menu',
        label: 'Menú',
        icon: <IconMobile size={18} />,
        active: screen === 'mobile' && mobileTab !== 'orders',
        onClick: () => {
          setMobileTab('menu');
          setScreen('mobile');
        },
      },
    ]
    : null;

  const readyOrders = useMemo(() => activeOrders.filter((order) => order.status === 'ready'), [activeOrders]);
  const payableOrders = useMemo(() => activeOrders.filter((order) => order.billingStatus === 'payable'), [activeOrders]);
  const pendingServiceAlerts = useMemo(() => serviceAlerts.filter((alert) => !seenNotifications.alerts.includes(alert.id)), [seenNotifications.alerts, serviceAlerts]);
  const pendingReadyOrders = useMemo(() => readyOrders.filter((order) => !seenNotifications.readyOrders.includes(order.id)), [readyOrders, seenNotifications.readyOrders]);
  const pendingPayableOrders = useMemo(() => payableOrders.filter((order) => !seenNotifications.payableOrders.includes(order.id)), [payableOrders, seenNotifications.payableOrders]);
  const readyKitchenCount = pendingReadyOrders.length;
  const payableOrdersCount = pendingPayableOrders.length;
  const serviceAlertsCount = pendingServiceAlerts.length;
  const notificationCount = readyKitchenCount + payableOrdersCount + serviceAlertsCount;
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:8443';
  const qrTarget = useMemo(() => {
    const params = new URLSearchParams();
    params.set('mode', qrMode);
    params.set('entry', 'qr');

    if (selectedTable) {
      params.set('tableId', selectedTable.id);
      params.set('tableNumber', String(selectedTable.number));
    }

    return `${currentOrigin}/#/mobile?${params.toString()}`;
  }, [currentOrigin, qrMode, selectedTable]);
  const qrTitle = selectedTable
    ? `Mesa ${selectedTable.number.toString().padStart(2, '0')}`
    : 'Servicio general';
  const qrDescription = qrMode === 'menu'
    ? 'El cliente abre el menú móvil con contexto del restaurante y, si aplica, la mesa seleccionada.'
    : qrMode === 'waiter'
      ? 'El cliente puede solicitar atención y empezar un pedido desde la vista móvil parametrizada.'
      : 'El cliente entra a una vista orientada a revisar la cuenta y solicitar cobro en la mesa asociada.';
  const uiScalePercent = uiScaleConfig[screen] ?? 95;
  const uiScaleFactor = uiScalePercent / 100;
  const uiScaleStyle = {
    transform: `scale(${uiScaleFactor})`,
    transformOrigin: 'top left',
    width: `${100 / uiScaleFactor}vw`,
    height: `${100 / uiScaleFactor}dvh`,
  } as React.CSSProperties;

  useEffect(() => {
    return subscribeUiScaleChanges(() => {
      setUiScaleConfig(readUiScaleConfig());
    });
  }, []);

  useEffect(() => {
    setCurrentNotificationActor(actor);
  }, [actor]);

  useEffect(() => {
    if (profileModalOpen) {
      setProfileAvatarDraft(session?.user.avatarUrl ?? '');
      setProfileMessage('Carga una foto JPG o PNG para identificar este usuario en el sistema.');
    }
  }, [profileModalOpen, session?.user.avatarUrl]);

  const handleProfileImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setProfileMessage('Solo se permiten imágenes JPG o PNG.');
      event.target.value = '';
      return;
    }

    if (file.size > 1_200_000) {
      setProfileMessage('La imagen debe pesar máximo 1.2 MB para sincronizarla en SQLite.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfileAvatarDraft(reader.result);
        setProfileMessage(`Foto cargada: ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    try {
      const result = await updateProfile({ avatarUrl: profileAvatarDraft || undefined });
      setProfileMessage(result.message);
      if (result.ok) {
        setProfileModalOpen(false);
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  const goBackInsideApp = () => {
    if (exitPromptOpen) {
      setExitPromptOpen(false);
      return true;
    }

    if (notificationsModalOpen) {
      setNotificationsModalOpen(false);
      return true;
    }

    if (qrModalOpen) {
      setQrModalOpen(false);
      return true;
    }

    if (mobileDrawerOpen) {
      setMobileDrawerOpen(false);
      return true;
    }

    while (screenHistoryRef.current.length > 0) {
      const previousScreen = screenHistoryRef.current.pop();
      if (!previousScreen || previousScreen === screen || !roleScreens.includes(previousScreen)) {
        continue;
      }

      skipHistoryRef.current = true;
      setScreen(previousScreen);
      return true;
    }

    if (screen !== rootScreen && roleScreens.includes(rootScreen)) {
      skipHistoryRef.current = true;
      setScreen(rootScreen);
      return true;
    }

    return false;
  };

  const handleExitApp = async () => {
    setExitPromptOpen(false);
    if (Capacitor.isNativePlatform()) {
      await CapacitorApp.exitApp();
    }
  };

  const handleSignOut = () => {
    setMobileDrawerOpen(false);
    setNotificationsModalOpen(false);
    setQrModalOpen(false);
    setProfileModalOpen(false);
    void signOut();
  };

  const handleSignOutPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'touch') {
      event.preventDefault();
      signOutTouchHandledRef.current = true;
      handleSignOut();
    }
  };

  const handleSignOutClick = () => {
    if (signOutTouchHandledRef.current) {
      signOutTouchHandledRef.current = false;
      return;
    }
    handleSignOut();
  };

  const markNotificationsSeen = (input: Partial<SeenNotificationsState>) => {
    setSeenNotifications((current) => ({
      alerts: mergeSeenValues(current.alerts, input.alerts ?? []),
      readyOrders: mergeSeenValues(current.readyOrders, input.readyOrders ?? []),
      payableOrders: mergeSeenValues(current.payableOrders, input.payableOrders ?? []),
    }));
  };

  const openPayableOrder = (orderId: string, tableId?: string) => {
    if (tableId) {
      selectTable(tableId);
    }
    selectAccount(orderId);
    markNotificationsSeen({ payableOrders: [orderId] });
    setNotificationsModalOpen(false);
    setScreen('pos');
  };

  const openReadyOrder = (orderId: string, tableId?: string) => {
    if (tableId) {
      selectTable(tableId);
    }
    selectAccount(orderId);
    markNotificationsSeen({ readyOrders: [orderId] });
    setNotificationsModalOpen(false);
    setScreen('kitchen');
  };

  const openServiceAlert = (alertId: string, input: { tableId?: string; orderId?: string; type: 'waiter' | 'account' | 'customer-order' }) => {
    if (input.tableId) {
      selectTable(input.tableId);
    }
    if (input.orderId) {
      selectAccount(input.orderId);
    }
    markNotificationsSeen({
      alerts: [alertId],
      payableOrders: input.type === 'account' && input.orderId ? [input.orderId] : [],
    });
    setNotificationsModalOpen(false);
    setScreen(input.type === 'account' ? 'pos' : input.type === 'customer-order' ? 'tables' : 'tables');
  };

  useEffect(() => {
    if (publicQrRoute.isPublicQrRoute) {
      return;
    }

    const nextHash = `#/${screen}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [publicQrRoute.isPublicQrRoute, screen]);

  useEffect(() => {
    if (lastScreenRef.current === screen) {
      return;
    }

    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      lastScreenRef.current = screen;
      return;
    }

    const previousScreen = lastScreenRef.current;
    const nextHistory = [...screenHistoryRef.current, previousScreen].filter((entry, index, source) => source.lastIndexOf(entry) === index);
    screenHistoryRef.current = nextHistory.slice(-8);
    lastScreenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    if (!session || !isCompactShell) {
      return;
    }

    const mobileHome = MOBILE_HOME_SCREEN[actor] ?? roleScreens[0] ?? 'pos';
    if (!roleScreens.includes(screen)) {
      setScreen(mobileHome);
      return;
    }

    if (actor === 'mesero' && screen === 'pos') {
      setScreen('tables');
    }
  }, [actor, isCompactShell, roleScreens, screen, session, setScreen]);

  useEffect(() => {
    const syncScreenFromHash = () => {
      const screenFromHash = getScreenFromHash();
      if (screenFromHash && screenFromHash !== screen) {
        setScreen(screenFromHash);
      }
    };

    window.addEventListener('hashchange', syncScreenFromHash);
    return () => {
      window.removeEventListener('hashchange', syncScreenFromHash);
    };
  }, [screen]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return undefined;
    }

    const subscription = CapacitorApp.addListener('backButton', () => {
      if (goBackInsideApp()) {
        return;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 1800) {
        setExitPromptOpen(true);
        lastBackPressRef.current = 0;
        return;
      }

      lastBackPressRef.current = now;
      notify('info', 'Presiona atrás nuevamente para confirmar si deseas salir.', {
        title: 'Salir de la aplicación',
        duration: 1800,
      });
    });

    return () => {
      void subscription.then((listener) => listener.remove());
    };
  }, [exitPromptOpen, mobileDrawerOpen, notificationsModalOpen, notify, qrModalOpen, roleScreens, rootScreen, screen, setScreen]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    window.localStorage.setItem(NOTIFICATION_SEEN_STORAGE_KEY, JSON.stringify(seenNotifications));
  }, [seenNotifications]);

  useEffect(() => {
    const currentAlertIds = new Set(serviceAlerts.map((alert) => alert.id));
    const currentReadyIds = new Set(readyOrders.map((order) => order.id));
    const currentPayableIds = new Set(payableOrders.map((order) => order.id));

    setSeenNotifications((current) => {
      const next = {
        alerts: current.alerts.filter((id) => currentAlertIds.has(id)),
        readyOrders: current.readyOrders.filter((id) => currentReadyIds.has(id)),
        payableOrders: current.payableOrders.filter((id) => currentPayableIds.has(id)),
      };

      if (
        next.alerts.length === current.alerts.length
        && next.readyOrders.length === current.readyOrders.length
        && next.payableOrders.length === current.payableOrders.length
      ) {
        return current;
      }

      return next;
    });
  }, [payableOrders, readyOrders, serviceAlerts]);

  useEffect(() => {
    if (screen === 'pos' && activeOrder?.billingStatus === 'payable') {
      markNotificationsSeen({ payableOrders: [activeOrder.id] });
    }
  }, [activeOrder, screen]);

  useEffect(() => {
    if (screen === 'kitchen' && readyOrders.length > 0) {
      markNotificationsSeen({ readyOrders: readyOrders.map((order) => order.id) });
    }
  }, [readyOrders, screen]);

  if (!session && publicQrRoute.isPublicQrRoute) {
    return <MobileWaiterScreen publicAccess />;
  }

  if (!session) {
    return <SessionGate />;
  }

  const renderScreen = () => (
    <>
      {screen === 'pos' && can('screen.pos') && <POSScreen />}
      {screen === 'tables' && can('screen.tables') && <TablesScreen />}
      {screen === 'kitchen' && can('screen.kitchen') && <KitchenScreen />}
      {screen === 'reports' && can('screen.reports') && <ReportsScreen />}
      {screen === 'settings' && can('screen.settings') && <SettingsScreen />}
      {screen === 'design-system' && can('screen.design-system') && <DesignSystemScreen />}
      {screen === 'mobile' && can('screen.mobile') && <MobileWaiterScreen />}
    </>
  );

  const renderExitModal = () => (
    <Modal
      open={exitPromptOpen}
      onClose={() => setExitPromptOpen(false)}
      title="Salir de la aplicación"
      width={420}
    >
      <div className="p-6">
        <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          ¿Deseas cerrar esta APK ahora o seguir trabajando en el flujo actual?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setExitPromptOpen(false)}>Seguir en la app</Button>
          <Button variant="primary" onClick={() => { void handleExitApp(); }}>Salir ahora</Button>
        </div>
      </div>
    </Modal>
  );

  const renderProfileModal = () => (
    <Modal open={profileModalOpen} onClose={() => setProfileModalOpen(false)} title="Perfil del usuario" width={520}>
      <div className="p-6 space-y-5">
        <div className="flex items-center gap-4">
          <Avatar src={profileAvatarDraft || session.user.avatarUrl} name={session.user.name} size={72} />
          <div className="min-w-0">
            <p className="text-[16px] font-bold" style={{ color: 'var(--text-primary)' }}>{session.user.name}</p>
            <p className="mt-1 text-[12px]" style={{ color: 'var(--text-muted)' }}>{session.user.roleName} · {session.user.email}</p>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>{session.user.shiftLabel ?? 'Sin turno asignado'}</p>
          </div>
        </div>
        <Card>
          <div className="space-y-3">
            <div>
              <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>Foto de perfil</p>
              <p className="mt-1 text-[12px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>{profileMessage}</p>
            </div>
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={handleProfileImageUpload}
              className="w-full rounded-[10px] border px-3 py-2 text-[13px]"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => setProfileAvatarDraft('')} disabled={!profileAvatarDraft}>Quitar foto</Button>
              <Button variant="primary" onClick={() => { void handleSaveProfile(); }} loading={isSavingProfile}>Guardar perfil</Button>
            </div>
          </div>
        </Card>
      </div>
    </Modal>
  );

  if (isCompactShell) {
    const mobileTitle = screen === 'mobile' && actor === 'mesero'
      ? (mobileTab === 'orders' ? 'Pedidos de servicio' : mobileTab === 'profile' ? 'Perfil de servicio' : 'Menú de servicio')
      : SCREEN_TITLES[screen];
    const compactNavItems = compactMeseroNavItems ?? mobileNavItems.map((item) => ({
      id: item,
      label: item === 'mobile' && actor === 'mesero' ? 'Menú' : SCREEN_TITLES[item],
      icon: SCREEN_ICONS[item],
      active: screen === item,
      onClick: () => setScreen(item),
    }));
    const compactContextLabel = screen === 'mobile' && actor === 'mesero'
      ? (mobileTab === 'orders' ? `${activeOrders.length} pedidos activos` : mobileTab === 'profile' ? 'Perfil operativo' : 'Menú de servicio')
      : screen === 'tables' && selectedTable
        ? `Mesa ${selectedTable.number.toString().padStart(2, '0')}`
        : screen === 'pos' && payableOrdersCount > 0
          ? `${payableOrdersCount} por cobrar`
          : screen === 'kitchen'
            ? `${readyKitchenCount} listos`
            : SCREEN_TITLES[screen];
    return (
      <div className="flex h-screen w-screen flex-col overflow-hidden" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)', ...uiScaleStyle }}>
        <div
          className="relative z-20 flex-shrink-0 border-b"
          style={{
            paddingTop: 'max(12px, env(safe-area-inset-top))',
            background: 'linear-gradient(180deg, color-mix(in srgb, var(--bg-surface) 88%, var(--bg-base) 12%) 0%, var(--bg-surface) 100%)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileDrawerOpen(true)}
                className="flex h-11 w-11 items-center justify-center rounded-[14px] border transition-all hover:brightness-110"
                style={{ borderColor: 'var(--border)', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
              >
                <IconMenu size={18} />
              </button>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>{session.user.roleName}</p>
                <h1 className="truncate text-[20px] font-black leading-tight" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{mobileTitle}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setNotificationsModalOpen(true)}
                className="relative flex h-10 w-10 items-center justify-center rounded-[14px] border"
                style={{ borderColor: 'var(--border)', background: 'var(--bg-card)', color: 'var(--text-muted)' }}
              >
                <IconBell size={17} />
                {notificationCount > 0 && (
                  <span className="absolute -right-1 -top-1 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center text-[9px] font-bold" style={{ background: 'var(--error)', color: '#fff' }}>
                    {notificationCount}
                  </span>
                )}
              </button>
              <button type="button" onClick={() => setProfileModalOpen(true)} className="rounded-full" title="Abrir perfil de usuario">
                <Avatar src={session.user.avatarUrl} name={session.user.name} size={36} />
              </button>
            </div>
          </div>

          <div className="px-4 pb-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-[16px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>Operador</p>
                <p className="mt-1 text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>{session.user.name}</p>
                <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>v{appVersion}</p>
              </div>
              <div className="rounded-[16px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>Contexto</p>
                <p className="mt-1 text-[14px] font-semibold" style={{ color: screen === 'mobile' && actor === 'mesero' ? 'var(--accent)' : 'var(--text-primary)' }}>{compactContextLabel}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="app-shell-scroll min-h-0 flex-1">{renderScreen()}</div>

        <div
          className="z-20 flex-shrink-0 border-t px-3 pb-3 pt-2"
          style={{
            paddingBottom: 'max(12px, calc(env(safe-area-inset-bottom) + 8px))',
            background: 'color-mix(in srgb, var(--bg-surface) 90%, var(--bg-base) 10%)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(compactNavItems.length, 1)}, minmax(0, 1fr))` }}>
            {compactNavItems.map((item) => {
              return (
                <button
                  key={item.id}
                  onClick={item.onClick}
                  className="flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-[16px] border px-2 py-2 transition-all"
                  style={{
                    borderColor: item.active ? 'var(--accent)' : 'var(--border)',
                    background: item.active ? 'var(--accent-subtle)' : 'var(--bg-card)',
                    color: item.active ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {item.icon}
                  <span className="text-[10px] font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between rounded-[14px] border px-3 py-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Sesión local activa · {session.user.roleName}</p>
            <button type="button" onPointerDown={handleSignOutPointerDown} onClick={handleSignOutClick} className="min-h-[36px] rounded-[10px] px-3 text-[11px] font-semibold touch-manipulation" style={{ color: 'var(--accent)' }}>Salir</button>
          </div>
          <p className="mt-2 text-center text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>Powered By Cristian Bonelo</p>
        </div>

        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-40 flex" style={{ background: 'rgba(15,15,15,0.42)' }} onClick={() => setMobileDrawerOpen(false)}>
            <div className="relative h-full" onClick={(event) => event.stopPropagation()}>
              <Sidebar
                current={screen}
                onNav={(nextScreen) => {
                  setScreen(nextScreen);
                  setMobileDrawerOpen(false);
                }}
                dark={dark}
                onToggleDark={() => setMode(dark ? 'light' : 'dark')}
                actor={actor}
                kitchenAlerts={readyKitchenCount}
                billingAlerts={payableOrdersCount}
              />
              <button
                onClick={() => setMobileDrawerOpen(false)}
                className="absolute left-[calc(100%+12px)] top-[max(20px,env(safe-area-inset-top))] flex h-10 w-10 items-center justify-center rounded-full"
                style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)', boxShadow: 'var(--shadow-md)' }}
              >
                <IconX size={16} />
              </button>
            </div>
          </div>
        )}

        <Modal
          open={qrModalOpen}
          onClose={() => setQrModalOpen(false)}
          title="Código QR operativo"
          width={860}
        >
          <div className="p-6">
            <div className="grid gap-6 lg:grid-cols-[0.92fr_1.08fr]">
              <div className="space-y-4">
                <Card>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Destino del QR</p>
                        <p className="mt-1 text-[16px] font-semibold" style={{ color: 'var(--text-primary)' }}>{qrTitle}</p>
                      </div>
                      <Badge variant="accent">QR activo</Badge>
                    </div>
                    <p className="text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      Genera un acceso directo escaneable para cliente, autoservicio o cuenta. Si hay una mesa activa, el QR queda asociado a esa mesa.
                    </p>
                  </div>
                </Card>

                <div className="grid gap-3">
                  {[
                    { value: 'menu', label: 'Ver menú', description: 'Abre el menú móvil para explorar productos y preparar pedido.' },
                    { value: 'waiter', label: 'Llamar / pedir atención', description: 'Entra con foco en atención de mesa y pedido rápido.' },
                    { value: 'account', label: 'Revisar cuenta', description: 'Dirige al flujo móvil con contexto para consultar y solicitar cobro.' },
                  ].map((item) => (
                    <button
                      key={item.value}
                      onClick={() => setQrMode(item.value as 'menu' | 'waiter' | 'account')}
                      className="rounded-[14px] border px-4 py-4 text-left transition-all hover:brightness-105"
                      style={{
                        borderColor: qrMode === item.value ? 'var(--accent)' : 'var(--border)',
                        background: qrMode === item.value ? 'var(--accent-subtle)' : 'var(--bg-card)',
                      }}
                    >
                      <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{item.label}</p>
                      <p className="mt-1 text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{item.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <Card>
                  <div className="flex flex-col items-center gap-4">
                    <div className="rounded-[20px] bg-white p-4">
                      <QRCode value={qrTarget} size={220} />
                    </div>
                    <div className="w-full rounded-[12px] border px-4 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Comportamiento actual</p>
                      <p className="mt-2 text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{qrDescription}</p>
                    </div>
                    <div className="w-full rounded-[12px] border px-4 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Enlace generado</p>
                      <p className="mt-2 break-all text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{qrTarget}</p>
                    </div>
                  </div>
                </Card>

                <div className="flex flex-wrap gap-2 justify-end">
                  <Button variant="ghost" onClick={() => setQrModalOpen(false)}>Cerrar</Button>
                  <Button variant="outline" onClick={() => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      void navigator.clipboard.writeText(qrTarget);
                    }
                  }}>Copiar enlace</Button>
                  <Button variant="primary" onClick={() => {
                    if (typeof window !== 'undefined') {
                      window.open(qrTarget, '_blank', 'noopener,noreferrer');
                    }
                  }}>Abrir vista QR</Button>
                </div>
              </div>
            </div>
          </div>
        </Modal>

        <Modal
          open={notificationsModalOpen}
          onClose={() => setNotificationsModalOpen(false)}
          title="Alertas operativas"
          width={980}
          overlayStyle={{ background: 'linear-gradient(180deg, rgba(15,15,15,0.58) 0%, rgba(15,15,15,0.72) 100%)' }}
        >
          <div className="p-6 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Card padding="sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Alertas QR pendientes</p>
                <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{serviceAlertsCount}</p>
              </Card>
              <Card padding="sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Cocina lista pendiente</p>
                <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{readyKitchenCount}</p>
              </Card>
              <Card padding="sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Por cobrar pendiente</p>
                <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{payableOrdersCount}</p>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
              <Card>
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Por cobrar</p>
                      <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Carga el pedido real en POS para avanzar directamente con el cobro.</p>
                    </div>
                    <Badge variant={pendingPayableOrders.length > 0 ? 'warning' : 'muted'}>{pendingPayableOrders.length} pendientes</Badge>
                  </div>

                  {pendingPayableOrders.length === 0 ? (
                    <div className="rounded-[12px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay cuentas por cobrar pendientes.</p>
                    </div>
                  ) : pendingPayableOrders.map((order) => (
                    <button
                      key={order.id}
                      onClick={() => openPayableOrder(order.id, order.tableId)}
                      className="w-full rounded-[12px] border px-4 py-4 text-left transition-all hover:brightness-105"
                      style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>Pedido #{order.number}</p>
                          <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>Mesa {order.tableNumber ? String(order.tableNumber).padStart(2, '0') : '--'} · {order.accountLabel}</p>
                        </div>
                        <Badge variant="warning">Por cobrar</Badge>
                      </div>
                    </button>
                  ))}
                </div>
              </Card>

              <div className="space-y-4">
                <Card>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Alertas de servicio</p>
                        <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Solicitudes QR y avisos listos para atender.</p>
                      </div>
                      <Badge variant={pendingServiceAlerts.length > 0 ? 'info' : 'muted'}>{pendingServiceAlerts.length} activas</Badge>
                    </div>

                    {pendingServiceAlerts.length === 0 ? (
                      <div className="rounded-[12px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                        <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay alertas operativas pendientes.</p>
                      </div>
                    ) : pendingServiceAlerts.map((alert) => (
                      <div key={alert.id} className="rounded-[12px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                        <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{alert.message}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button size="sm" variant="secondary" onClick={() => openServiceAlert(alert.id, { tableId: alert.tableId, orderId: alert.orderId, type: alert.type })}>Abrir</Button>
                          <Button size="sm" variant="ghost" onClick={() => { void resolveAlert(alert.id); }}>Atendida</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Pedidos listos</p>
                        <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Atajos de cocina hacia entrega.</p>
                      </div>
                      <Badge variant={pendingReadyOrders.length > 0 ? 'success' : 'muted'}>{pendingReadyOrders.length} listos</Badge>
                    </div>

                    {pendingReadyOrders.length === 0 ? (
                      <div className="rounded-[12px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                        <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay pedidos listos pendientes.</p>
                      </div>
                    ) : pendingReadyOrders.map((order) => (
                      <button
                        key={order.id}
                        onClick={() => openReadyOrder(order.id, order.tableId)}
                        className="w-full rounded-[12px] border px-4 py-4 text-left transition-all hover:brightness-105"
                        style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>Pedido #{order.number}</p>
                            <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>Mesa {order.tableNumber ? String(order.tableNumber).padStart(2, '0') : '--'} · {order.waiter}</p>
                          </div>
                          <Badge variant="success">Listo</Badge>
                        </div>
                      </button>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </Modal>
        {renderExitModal()}
        {renderProfileModal()}
      </div>
    );
  }

  return (
    <div
      className="flex h-screen w-screen overflow-hidden"
      style={{ background: 'var(--bg-base)', color: 'var(--text-primary)', ...uiScaleStyle }}
    >
      {/* Left Sidebar */}
      <Sidebar
        current={screen}
        onNav={setScreen}
        dark={dark}
        onToggleDark={() => setMode(dark ? 'light' : 'dark')}
        actor={actor}
        kitchenAlerts={readyKitchenCount}
        billingAlerts={payableOrdersCount}
      />

      {/* Main area */}
      <div className="flex min-h-0 flex-col flex-1 overflow-hidden">
        {/* Global top bar — only for non-mobile screens */}
        {screen !== 'mobile' && (
          <header
            className="flex-shrink-0 flex items-center justify-between px-5 border-b"
            style={{
              height: 'var(--topbar-h)',
              background: 'var(--bg-surface)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center gap-3">
              <span className="text-[18px] font-black" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
                {SCREEN_TITLES[screen]}
              </span>
              {selectedTable && (screen === 'pos' || screen === 'tables') && (
                <span className="text-[12px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  Mesa activa: {selectedTable.number.toString().padStart(2, '0')}
                </span>
              )}
              {screen === 'kitchen' && readyKitchenCount > 0 && (
                <span className="text-[12px] font-medium" style={{ color: 'var(--warning)' }}>
                  {readyKitchenCount} pedidos listos por entregar
                </span>
              )}
              {screen === 'pos' && payableOrdersCount > 0 && (
                <span className="text-[12px] font-medium" style={{ color: 'var(--warning)' }}>
                  {payableOrdersCount} cuentas por cobrar
                </span>
              )}
            </div>

            {/* Right actions */}
            <div className="flex items-center gap-2">
              <div className="hidden md:flex flex-col items-end leading-tight px-2">
                <span className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>{session.user.name}</span>
                <span className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{session.user.roleName}</span>
              </div>
              <button
                onClick={() => setQrModalOpen(true)}
                className="w-8 h-8 flex items-center justify-center rounded-lg transition-all hover:brightness-110"
                style={{ color: 'var(--text-muted)' }}
                title="Código QR"
              >
                <IconQR size={18} />
              </button>
              <button
                onClick={() => setNotificationsModalOpen(true)}
                className="relative w-8 h-8 flex items-center justify-center rounded-lg transition-all hover:brightness-110"
                style={{ color: 'var(--text-muted)' }}
                title={notificationCount > 0 ? `${serviceAlertsCount} alertas operativas, ${readyKitchenCount} alertas de cocina y ${payableOrdersCount} cuentas por cobrar` : 'Notificaciones'}
              >
                <IconBell size={18} />
                {notificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center text-[9px] font-bold" style={{ background: 'var(--error)', color: '#fff' }}>
                    {notificationCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onPointerDown={handleSignOutPointerDown}
                onClick={handleSignOutClick}
                className="min-h-[34px] rounded-lg px-3 py-1 text-[11px] font-semibold transition-all hover:brightness-110 touch-manipulation"
                style={{ color: 'var(--text-muted)' }}
                title="Cerrar sesión local"
              >
                Salir
              </button>
              <button type="button" onClick={() => setProfileModalOpen(true)} className="rounded-full" title="Abrir perfil de usuario">
                <Avatar src={session.user.avatarUrl} name={session.user.name} size={30} />
              </button>
            </div>
          </header>
        )}

        {/* Screen content */}
        <div className="app-scroll flex min-h-0 flex-1 overflow-hidden">
          {renderScreen()}
        </div>

        <Modal open={qrModalOpen} onClose={() => setQrModalOpen(false)} title="Código QR operativo" width={860}>
          <div className="p-6">
            <div className="grid gap-6 lg:grid-cols-[0.92fr_1.08fr]">
              <div className="space-y-4">
                <Card>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Destino del QR</p>
                        <p className="mt-1 text-[16px] font-semibold" style={{ color: 'var(--text-primary)' }}>{qrTitle}</p>
                      </div>
                      <Badge variant="accent">QR activo</Badge>
                    </div>
                    <p className="text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      Genera un acceso directo escaneable para cliente, autoservicio o cuenta. Si hay una mesa activa, el QR queda asociado a esa mesa.
                    </p>
                  </div>
                </Card>

                <div className="grid gap-3">
                  {[
                    { value: 'menu', label: 'Ver menú', description: 'Abre el menú móvil para explorar productos y preparar pedido.' },
                    { value: 'waiter', label: 'Llamar / pedir atención', description: 'Entra con foco en atención de mesa y pedido rápido.' },
                    { value: 'account', label: 'Revisar cuenta', description: 'Dirige al flujo móvil con contexto para consultar y solicitar cobro.' },
                  ].map((item) => (
                    <button
                      key={item.value}
                      onClick={() => setQrMode(item.value as 'menu' | 'waiter' | 'account')}
                      className="rounded-[14px] border px-4 py-4 text-left transition-all hover:brightness-105"
                      style={{
                        borderColor: qrMode === item.value ? 'var(--accent)' : 'var(--border)',
                        background: qrMode === item.value ? 'var(--accent-subtle)' : 'var(--bg-card)',
                      }}
                    >
                      <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{item.label}</p>
                      <p className="mt-1 text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{item.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <Card>
                  <div className="flex flex-col items-center gap-4">
                    <div className="rounded-[20px] bg-white p-4">
                      <QRCode value={qrTarget} size={220} />
                    </div>
                    <div className="w-full rounded-[12px] border px-4 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Comportamiento actual</p>
                      <p className="mt-2 text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{qrDescription}</p>
                    </div>
                    <div className="w-full rounded-[12px] border px-4 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Enlace generado</p>
                      <p className="mt-2 break-all text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{qrTarget}</p>
                    </div>
                  </div>
                </Card>

                <div className="flex flex-wrap gap-2 justify-end">
                  <Button variant="ghost" onClick={() => setQrModalOpen(false)}>Cerrar</Button>
                  <Button variant="outline" onClick={() => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      void navigator.clipboard.writeText(qrTarget);
                    }
                  }}>Copiar enlace</Button>
                  <Button variant="primary" onClick={() => {
                    if (typeof window !== 'undefined') {
                      window.open(qrTarget, '_blank', 'noopener,noreferrer');
                    }
                  }}>Abrir vista QR</Button>
                </div>
              </div>
            </div>
          </div>
        </Modal>

        <Modal
          open={notificationsModalOpen}
          onClose={() => setNotificationsModalOpen(false)}
          title="Alertas operativas"
          width={980}
          overlayStyle={{ background: 'linear-gradient(180deg, rgba(15,15,15,0.58) 0%, rgba(15,15,15,0.72) 100%)' }}
        >
          <div className="p-6 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Card padding="sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Alertas QR pendientes</p>
                <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{serviceAlertsCount}</p>
              </Card>
              <Card padding="sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Cocina lista pendiente</p>
                <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{readyKitchenCount}</p>
              </Card>
              <Card padding="sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Por cobrar pendiente</p>
                <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{payableOrdersCount}</p>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
              <Card>
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Por cobrar</p>
                      <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Carga el pedido real en POS para avanzar directamente con el cobro.</p>
                    </div>
                    <Badge variant={pendingPayableOrders.length > 0 ? 'warning' : 'muted'}>{pendingPayableOrders.length} pendientes</Badge>
                  </div>

                  {pendingPayableOrders.length === 0 ? (
                    <div className="rounded-[14px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay cuentas pendientes por gestionar. Las que abras en POS dejan de contar como notificación pendiente.</p>
                    </div>
                  ) : pendingPayableOrders.map((order) => (
                    <div key={order.id} className="rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                            Pedido #{order.number} · {order.accountLabel}
                          </p>
                          <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {order.tableNumber ? `Mesa ${String(order.tableNumber).padStart(2, '0')}` : 'Sin mesa'} · {order.waiter || 'Sin mesero asignado'}
                          </p>
                        </div>
                        <Badge variant="warning">{order.total.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })}</Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button variant="primary" size="sm" onClick={() => openPayableOrder(order.id, order.tableId)}>
                          Cargar cobro
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => {
                          markNotificationsSeen({ payableOrders: [order.id] });
                        }}>
                          Marcar visto
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="space-y-4">
                <Card>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Alertas de servicio</p>
                        <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Abre el contexto correcto o resuelve la solicitud desde aquí.</p>
                      </div>
                      <Badge variant={pendingServiceAlerts.length > 0 ? 'info' : 'muted'}>{pendingServiceAlerts.length}</Badge>
                    </div>

                    {pendingServiceAlerts.length === 0 ? (
                      <div className="rounded-[14px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                        <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay alertas QR abiertas en este momento.</p>
                      </div>
                    ) : pendingServiceAlerts.map((alert) => (
                      <div key={alert.id} className="rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                        <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{alert.message}</p>
                        <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {alert.tableNumber ? `Mesa ${String(alert.tableNumber).padStart(2, '0')}` : 'Mesa sin contexto'} · {alert.type === 'customer-order' ? 'Pedido cliente' : alert.type === 'account' ? 'Solicitud de cuenta' : 'Solicitud de atención'}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" onClick={() => openServiceAlert(alert.id, { tableId: alert.tableId, orderId: alert.orderId, type: alert.type })}>
                            Abrir gestión
                          </Button>
                          {can('order.edit') && (
                            <Button variant="ghost" size="sm" disabled={isSyncing} onClick={() => {
                              markNotificationsSeen({ alerts: [alert.id] });
                              void resolveAlert(alert.id);
                            }}>
                              Resolver
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Cocina lista</p>
                        <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Cuando entres a cocina o abras un pedido listo, deja de contar como pendiente.</p>
                      </div>
                      <Badge variant={pendingReadyOrders.length > 0 ? 'accent' : 'muted'}>{pendingReadyOrders.length}</Badge>
                    </div>

                    {pendingReadyOrders.length === 0 ? (
                      <div className="rounded-[14px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                        <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay pedidos listos pendientes por revisar.</p>
                      </div>
                    ) : pendingReadyOrders.map((order) => (
                      <div key={order.id} className="rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                        <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                          Pedido #{order.number} · {order.accountLabel}
                        </p>
                        <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {order.tableNumber ? `Mesa ${String(order.tableNumber).padStart(2, '0')}` : 'Sin mesa'} · {order.items.length} productos
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" onClick={() => openReadyOrder(order.id, order.tableId)}>
                            Abrir en cocina
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => {
                            markNotificationsSeen({ readyOrders: [order.id] });
                          }}>
                            Marcar visto
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </Modal>
        {renderExitModal()}
        {renderProfileModal()}
      </div>
    </div>
  );
}
