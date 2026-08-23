import { useEffect, useMemo, useState } from 'react';
import { useAuth } from './auth';
import { clearStoredMobileApiBase, getStoredMobileApiBase, normalizeApiBase, probeApiBase, resolveApiBase, setStoredMobileApiBase, suggestLocalApiBase } from './api-base';
import MobileWaiterScreen from './screens/MobileWaiterScreen';
import { Badge, Button, Card, Input, Select } from './components/ui';
import { useNotifications } from './notifications';

function WaiterSessionGate() {
  const { activation, users, signIn, activate, isSigningIn, backendMessage, isLoading } = useAuth();
  const { notifyResult } = useNotifications();
  const allowedUsers = useMemo(() => users.filter((user) => user.actor === 'mesero' || user.actor === 'administrador'), [users]);
  const [userId, setUserId] = useState('');
  const [pin, setPin] = useState('');
  const [activationCode, setActivationCode] = useState('');
  const [message, setMessage] = useState('Inicia sesión con un mesero o administrador para operar la app dedicada de servicio.');
  const [apiBaseInput, setApiBaseInput] = useState(() => getStoredMobileApiBase() || suggestLocalApiBase());
  const [isTestingApi, setIsTestingApi] = useState(false);
  const hasBackendConnection = !isLoading && !backendMessage;

  useEffect(() => {
    if (!userId && allowedUsers[0]?.id) {
      setUserId(allowedUsers[0].id);
    }
  }, [allowedUsers, userId]);

  const userOptions = allowedUsers.map((user) => ({ value: user.id, label: `${user.name} · ${user.roleName}` }));

  const handleActivation = async () => {
    const result = await activate({ activationCode });
    setMessage(result.message);
    if (result.ok) {
      setActivationCode('');
    }
  };

  const handleLogin = async () => {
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
        throw new Error('Ingresa la IP o URL del backend. Ejemplo: 192.168.100.176 o https://api.tu-dominio.com/api');
      }

      setStoredMobileApiBase(normalized);
      notifyResult({ ok: true, message: `Backend guardado: ${normalized}` }, { successTitle: 'Conexión móvil configurada' });
      window.location.reload();
    } catch (error) {
      notifyResult({ ok: false, message: error instanceof Error ? error.message : 'No fue posible guardar la conexión móvil.' }, { errorTitle: 'Error de configuración móvil' });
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
      notifyResult({ ok: true, message: `Conexión exitosa con ${base}` }, { successTitle: 'Backend disponible' });
    } catch (error) {
      notifyResult({ ok: false, message: error instanceof Error ? error.message : 'No fue posible probar la conexión móvil.' }, { errorTitle: 'Conexión fallida' });
    } finally {
      setIsTestingApi(false);
    }
  };

  return (
    <div className="h-screen w-full overflow-y-auto px-4 py-6" style={{ background: `radial-gradient(circle at top left, var(--accent-subtle) 0%, transparent 26%), var(--bg-base)` }}>
      <div className="mx-auto flex min-h-full max-w-4xl items-start justify-center">
        <Card className="w-full max-w-[520px]" padding="lg" style={{ background: 'var(--bg-surface)', boxShadow: 'var(--shadow-xl)' }}>
          <div className="space-y-5">
            <div className="space-y-3 text-center">
              <Badge variant="accent">Cliente de mesero</Badge>
              <div>
                <h1 className="text-[28px] font-black leading-tight" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Servicio móvil operativo</h1>
                <p className="mt-2 text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Esta entrada carga el contrato especializado `waiter/*`. Un administrador también puede entrar para gestionar todo el flujo de meseros.
                </p>
              </div>
            </div>

            <div className="rounded-[14px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
              <div className="space-y-3">
                <div>
                  <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>Backend del restaurante</p>
                  <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Configura aquí la IP del nodo local o una URL pública segura antes de activar o iniciar sesión en la APK.
                  </p>
                </div>
                <Input
                  label="IP o URL del backend"
                  value={apiBaseInput}
                  onChange={(event) => setApiBaseInput(event.target.value)}
                  placeholder="192.168.100.176 o https://api.tu-dominio.com/api"
                  helper={`Base activa actual: ${resolveApiBase()}`}
                />
                <div className="grid grid-cols-1 gap-2">
                  <Button variant="secondary" fullWidth onClick={() => { void handleTestApiBase(); }} loading={isTestingApi}>Probar conexión</Button>
                  <Button fullWidth onClick={handleSaveApiBase}>Guardar nodo y recargar</Button>
                  <Button variant="ghost" fullWidth onClick={handleResetApiBase} style={{ border: '1px solid var(--border)', borderColor: 'var(--border)' }}>Usar detección automática</Button>
                </div>
              </div>
            </div>

            {!hasBackendConnection ? (
              <div className="space-y-3">
                <div className="rounded-[14px] border px-4 py-4" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--warning)' }}>Conexión requerida antes de activar</p>
                  <p className="mt-2 text-[12px] leading-relaxed" style={{ color: 'var(--warning)' }}>
                    Esta terminal todavía no logró hablar con el backend del restaurante. Primero configura y prueba la IP local o la URL pública; después de eso recién se mostrará activación o acceso operativo.
                  </p>
                </div>
                <Button fullWidth variant="secondary" onClick={() => window.location.reload()}>
                  Reintentar conexión
                </Button>
              </div>
            ) : !activation.activated ? (
              <div className="space-y-3">
                <Input label="Código de activación" value={activationCode} onChange={(event) => setActivationCode(event.target.value)} placeholder="Ingresa el código de activación local" />
                <Button fullWidth loading={isSigningIn || isLoading} onClick={() => { void handleActivation(); }}>
                  Activar sistema local
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <Select options={userOptions} value={userId} onChange={setUserId} label="Usuario operativo" />
                <Input label="PIN operativo" type="password" value={pin} onChange={(event) => setPin(event.target.value)} placeholder="Ingresa tu PIN" />
                <Button fullWidth loading={isSigningIn || isLoading} onClick={() => { void handleLogin(); }}>
                  Entrar al cliente de mesero
                </Button>
              </div>
            )}

            <div className="rounded-[14px] border px-4 py-3" style={{ borderColor: backendMessage ? 'var(--warning)' : 'var(--border)', background: backendMessage ? 'var(--warning-bg)' : 'var(--bg-card)' }}>
              <p className="text-[12px] leading-relaxed" style={{ color: backendMessage ? 'var(--warning)' : 'var(--text-secondary)' }}>
                {backendMessage ?? message}
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function WaiterApp() {
  const { session, signOut } = useAuth();

  if (!session) {
    return <WaiterSessionGate />;
  }

  if (session.user.actor !== 'mesero' && session.user.actor !== 'administrador') {
    return (
      <div className="min-h-screen w-full px-4 py-6" style={{ background: 'var(--bg-base)' }}>
        <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-3xl items-center justify-center">
          <Card className="w-full max-w-[480px]" padding="lg" style={{ background: 'var(--bg-surface)' }}>
            <div className="space-y-4 text-center">
              <Badge variant="warning">Acceso restringido</Badge>
              <h1 className="text-[24px] font-black" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Este cliente es para meseros o administrador</h1>
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                La sesión actual pertenece a {session.user.roleName}. Cierra sesión e ingresa con un usuario de mesero o administrador.
              </p>
              <Button variant="secondary" onClick={() => { void signOut(); }}>Cerrar sesión</Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return <MobileWaiterScreen />;
}
