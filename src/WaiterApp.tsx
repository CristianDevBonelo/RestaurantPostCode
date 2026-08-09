import { useEffect, useMemo, useState } from 'react';
import { useAuth } from './auth';
import MobileWaiterScreen from './screens/MobileWaiterScreen';
import { Badge, Button, Card, Input, Select } from './components/ui';

function WaiterSessionGate() {
  const { activation, users, signIn, activate, isSigningIn, backendMessage, isLoading } = useAuth();
  const allowedUsers = useMemo(() => users.filter((user) => user.actor === 'mesero' || user.actor === 'administrador'), [users]);
  const [userId, setUserId] = useState('');
  const [pin, setPin] = useState('');
  const [activationCode, setActivationCode] = useState('');
  const [message, setMessage] = useState('Inicia sesión con un mesero o administrador para operar la app dedicada de servicio.');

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

  return (
    <div className="min-h-screen w-full px-4 py-6" style={{ background: `radial-gradient(circle at top left, var(--accent-subtle) 0%, transparent 26%), var(--bg-base)` }}>
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-4xl items-center justify-center">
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

            {!activation.activated ? (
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
