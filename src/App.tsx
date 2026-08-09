import { useEffect, useMemo, useState } from 'react';
import type { Screen } from './types';
import Sidebar from './components/Sidebar';
import POSScreen from './screens/POSScreen';
import TablesScreen from './screens/TablesScreen';
import KitchenScreen from './screens/KitchenScreen';
import ReportsScreen from './screens/ReportsScreen';
import SettingsScreen from './screens/SettingsScreen';
import DesignSystemScreen from './screens/DesignSystemScreen';
import MobileWaiterScreen from './screens/MobileWaiterScreen';
import { IconQR, IconBell, IconCheck, IconKitchen, IconSettings, IconUsers, IconWarning } from './components/Icons';
import { Avatar, Badge, Button, Card, Input, Modal, Select } from './components/ui';
import { useNavigation } from './navigation';
import { useTheme } from './theme';
import { useOperations } from './operations';
import { useAuth } from './auth';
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

function SessionGate() {
  const { activation, users, signIn, activate, isSigningIn, backendMessage, isLoading } = useAuth();
  const [userId, setUserId] = useState('');
  const [pin, setPin] = useState('');
  const [activationCode, setActivationCode] = useState('');
  const [message, setMessage] = useState('Inicia sesión local con tu PIN operativo para cargar permisos y contexto del terminal.');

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

  const staffCount = users.length;
  const systemStatusLabel = activation.activated ? 'Sistema activado' : 'Activación pendiente';
  const systemStatusTone = activation.activated ? 'var(--success)' : 'var(--warning)';
  const systemStatusBackground = activation.activated ? 'var(--success-bg)' : 'var(--warning-bg)';

  return (
    <div
      className="min-h-screen w-full overflow-y-auto px-4 py-4 sm:px-5 sm:py-5 md:px-8 md:py-8"
      style={{
        background: `radial-gradient(circle at top left, var(--accent-subtle) 0%, transparent 28%), radial-gradient(circle at bottom right, rgba(26,110,189,0.12) 0%, transparent 24%), var(--bg-base)`,
      }}
    >
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] w-full max-w-6xl items-center lg:min-h-[calc(100vh-3rem)] xl:min-h-[calc(100vh-4rem)]">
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
                {!activation.activated ? (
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
  const { screen, setScreen, actor } = useNavigation();
  const { session, signOut, can } = useAuth();
  const { mode, setMode } = useTheme();
  const { selectedTable, activeOrders, serviceAlerts, resolveAlert, isSyncing } = useOperations();
  const dark = mode === 'dark';
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrMode, setQrMode] = useState<'menu' | 'waiter' | 'account'>('menu');
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);
  const publicQrRoute = readPublicQrRoute();

  const readyKitchenCount = activeOrders.filter((order) => order.status === 'ready').length;
  const payableOrdersCount = activeOrders.filter((order) => order.billingStatus === 'payable').length;
  const serviceAlertsCount = serviceAlerts.length;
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

  if (!session && publicQrRoute.isPublicQrRoute) {
    return <MobileWaiterScreen publicAccess />;
  }

  if (!session) {
    return <SessionGate />;
  }

  return (
    <div
      className="flex h-screen w-screen overflow-hidden"
      style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}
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
      <div className="flex flex-col flex-1 overflow-hidden">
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
                <span className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{session.user.role}</span>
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
                onClick={() => { void signOut(); }}
                className="rounded-lg px-2 py-1 text-[11px] font-semibold transition-all hover:brightness-110"
                style={{ color: 'var(--text-muted)' }}
                title="Cerrar sesión local"
              >
                Salir
              </button>
              <Avatar name={session.user.name} size={30} />
            </div>
          </header>
        )}

        {/* Screen content */}
        <div className="flex flex-1 overflow-hidden">
          {screen === 'pos' && can('screen.pos') && <POSScreen />}
          {screen === 'tables' && can('screen.tables') && <TablesScreen />}
          {screen === 'kitchen' && can('screen.kitchen') && <KitchenScreen />}
          {screen === 'reports' && can('screen.reports') && <ReportsScreen />}
          {screen === 'settings' && can('screen.settings') && <SettingsScreen />}
          {screen === 'design-system' && can('screen.design-system') && <DesignSystemScreen />}
          {screen === 'mobile' && can('screen.mobile') && <MobileWaiterScreen />}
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

        <Modal open={notificationsModalOpen} onClose={() => setNotificationsModalOpen(false)} title="Alertas operativas" width={760}>
          <div className="p-6 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Card padding="sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Alertas QR</p>
                <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{serviceAlertsCount}</p>
              </Card>
              <Card padding="sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Cocina lista</p>
                <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{readyKitchenCount}</p>
              </Card>
              <Card padding="sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Por cobrar</p>
                <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{payableOrdersCount}</p>
              </Card>
            </div>

            <Card padding="none">
              {serviceAlerts.length === 0 ? (
                <div className="p-5">
                  <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>No hay alertas QR abiertas en este momento.</p>
                </div>
              ) : serviceAlerts.map((alert, index) => (
                <div key={alert.id}>
                  {index > 0 && <div className="mx-4 h-px" style={{ background: 'var(--border)' }} />}
                  <div className="flex items-start justify-between gap-4 p-4">
                    <div>
                      <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{alert.message}</p>
                      <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {alert.tableNumber ? `Mesa ${String(alert.tableNumber).padStart(2, '0')}` : 'Mesa sin contexto'} · {alert.type === 'customer-order' ? 'Pedido cliente' : alert.type === 'account' ? 'Solicitud de cuenta' : 'Solicitud de atención'}
                      </p>
                    </div>
                    {can('order.edit') && (
                      <Button variant="outline" size="sm" disabled={isSyncing} onClick={() => { void resolveAlert(alert.id); }}>
                        Resolver
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </Card>
          </div>
        </Modal>
      </div>
    </div>
  );
}
