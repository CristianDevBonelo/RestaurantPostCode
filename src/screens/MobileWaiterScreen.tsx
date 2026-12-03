import { Capacitor } from '@capacitor/core';
import { useEffect, useMemo, useState } from 'react';
import type { CartItem, Category, PosOrder, PublicQrTablePayload, TableStatus } from '../types';
import {
  IconBell,
  IconCheck,
  IconClock,
  IconHome,
  IconKitchen,
  IconMinus,
  IconMic,
  IconPlus,
  IconSearch,
  IconShoppingCart,
  IconTable,
  IconUser,
  IconUsers,
  IconWarning,
  IconX,
} from '../components/Icons';
import { formatCurrency } from '../currency';
import { useNavigation } from '../navigation';
import { Badge, Button, Card, Input, Modal, Select } from '../components/ui';
import type { MobileTab } from '../types';
import { createPublicQrAlert, createPublicQrOrder, fetchPublicQrTable } from '../operations-api';
import { useWaiter } from '../waiter';
import { useAuth } from '../auth';
import { useNotifications } from '../notifications';
import { clearStoredMobileApiBase, getStoredMobileApiBase, normalizeApiBase, probeApiBase, resolveApiBase, setStoredMobileApiBase, suggestLocalApiBase } from '../api-base';
import { formatAlertAge, formatAlertLocation, getAlertVisualTone, primeMobileAudio, sortOperationalAlerts, triggerMobileAlertFeedback } from '../mobile-alerts';
import { isVoiceSearchSupported, startVoiceSearch } from '../voice-search';
import type { WaiterAlert } from '../waiter-api';

function MobileAlertCard({
  alert,
  actionLabel,
  onAction,
}: {
  alert: WaiterAlert;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const tone = getAlertVisualTone(alert);

  return (
    <div className="rounded-[12px] border px-3 py-3 space-y-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={tone.badge} size="sm">{tone.label}</Badge>
            <Badge variant="muted" size="sm">{tone.priority}</Badge>
          </div>
          <p className="mt-2 text-[11px] font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>{alert.message}</p>
        </div>
        {onAction && actionLabel && (
          <Button size="xs" variant="secondary" onClick={onAction}>{actionLabel}</Button>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 text-[10px]" style={{ color: 'var(--text-muted)' }}>
        <span>{formatAlertLocation(alert)}</span>
        <span>{formatAlertAge(alert.createdAt)}</span>
      </div>
    </div>
  );
}

function readQrParams() {
  if (typeof window === 'undefined') {
    return { mode: 'menu', tableId: '', tableNumber: '', entry: '' };
  }

  const hash = window.location.hash;
  const [, query = ''] = hash.split('?');
  const params = new URLSearchParams(query);

  return {
    mode: params.get('mode') ?? 'menu',
    tableId: params.get('tableId') ?? '',
    tableNumber: params.get('tableNumber') ?? '',
    entry: params.get('entry') ?? '',
  };
}

function PhoneFrame({ children, responsive = false }: { children: React.ReactNode; responsive?: boolean }) {
  if (Capacitor.isNativePlatform()) {
    return (
      <div className="min-h-screen w-full overflow-hidden" style={{ background: 'var(--bg-base)' }}>
        <div className="flex min-h-screen w-full flex-col overflow-hidden">
          {children}
        </div>
      </div>
    );
  }

  if (responsive) {
    return (
      <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden" style={{ background: 'var(--bg-base)' }}>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden" style={{ paddingBottom: 80 }}>
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center p-6 overflow-auto" style={{ background: 'var(--bg-base)' }}>
      <div className="flex flex-col items-center gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
          App de mesero móvil
        </p>
        <div
          className="relative overflow-hidden"
          style={{
            width: 375,
            height: 780,
            borderRadius: 44,
            border: '10px solid var(--bg-sidebar)',
            boxShadow: 'var(--shadow-xl), 0 0 0 2px var(--border)',
            background: 'var(--bg-base)',
            flexShrink: 0,
          }}
        >
          <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 w-28 h-7 rounded-b-[20px]" style={{ background: 'var(--bg-sidebar)' }} />
          <div className="flex justify-between items-center px-6 pt-2 pb-1 text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
            <span>9:41</span>
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>▐▐▐ ◈ ⬛</span>
          </div>
          <div className="h-full overflow-hidden flex flex-col" style={{ paddingBottom: 80 }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function PublicQrScreen() {
  const { notify, notifyResult } = useNotifications();
  const [payload, setPayload] = useState<PublicQrTablePayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('Cargando experiencia QR de la mesa...');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [tab, setTab] = useState<'menu' | 'account'>('menu');
  const qrParams = useMemo(readQrParams, []);

  const loadPayload = async () => {
    if (!qrParams.tableId) {
      setMessage('El código QR no tiene una mesa asociada válida.');
      notify('error', 'El código QR no tiene una mesa asociada válida.', { title: 'QR inválido' });
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetchPublicQrTable(qrParams.tableId);
      setPayload(response);
      setTab(qrParams.mode === 'account' ? 'account' : 'menu');
      setMessage(response.settings.welcomeMessage);
    } catch (error) {
      setPayload(null);
      const nextMessage = error instanceof Error ? error.message : 'No se pudo cargar la experiencia QR de la mesa.';
      setMessage(nextMessage);
      notify('error', nextMessage, { title: 'Error de carga QR' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadPayload();
  }, [qrParams.tableId]);

  const addToCart = (menuItemId: string) => {
    if (!payload) {
      return;
    }

    const item = payload.menu.find((entry) => entry.id === menuItemId);
    if (!item) {
      return;
    }

    setCart((prev) => {
      const existing = prev.find((entry) => entry.item.id === menuItemId);
      if (existing) {
        return prev.map((entry) => entry.item.id === menuItemId ? { ...entry, quantity: entry.quantity + 1 } : entry);
      }
      return [...prev, { item, quantity: 1 }];
    });
  };

  const updateCartQuantity = (menuItemId: string, delta: number) => {
    setCart((prev) => prev
      .map((entry) => entry.item.id === menuItemId ? { ...entry, quantity: Math.max(0, entry.quantity + delta) } : entry)
      .filter((entry) => entry.quantity > 0));
  };

  const publicMenu = payload?.menu ?? [];
  const publicAccounts = payload?.accounts ?? [];
  const cartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const cartTotal = cart.reduce((sum, entry) => sum + (entry.item.price * entry.quantity), 0);
  const currentAccount = payload?.activeOrder ?? publicAccounts[0] ?? null;

  const handleAlert = async (type: 'waiter' | 'account') => {
    if (!payload) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await createPublicQrAlert(payload.table.id, type);
      setMessage(response.message);
      await triggerMobileAlertFeedback('confirmation');
      notifyResult({ ok: true, message: response.message }, { successTitle: type === 'waiter' ? 'Mesero solicitado' : 'Cuenta solicitada' });
      await loadPayload();
    } catch (error) {
      const nextMessage = error instanceof Error ? error.message : 'No se pudo enviar la solicitud desde el QR.';
      setMessage(nextMessage);
      notifyResult({ ok: false, message: nextMessage }, { errorTitle: 'Error de solicitud QR' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOrder = async () => {
    if (!payload) {
      return;
    }

    if (cart.length === 0) {
      const nextMessage = 'Agrega al menos un producto antes de enviar el pedido.';
      setMessage(nextMessage);
      notifyResult({ ok: false, message: nextMessage }, { errorTitle: 'Pedido incompleto' });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await createPublicQrOrder(payload.table.id, cart.map((entry) => ({ menuItemId: entry.item.id, quantity: entry.quantity })));
      setCart([]);
      setMessage(response.message);
      await triggerMobileAlertFeedback('confirmation');
      notifyResult({ ok: true, message: response.message }, { successTitle: 'Pedido enviado' });
      await loadPayload();
      setTab('account');
    } catch (error) {
      const nextMessage = error instanceof Error ? error.message : 'No se pudo enviar el pedido desde el QR.';
      setMessage(nextMessage);
      notifyResult({ ok: false, message: nextMessage }, { errorTitle: 'Error al enviar pedido' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PhoneFrame>
      <div className="flex h-full flex-col overflow-hidden">
        <div className="border-b px-4 pt-4 pb-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>QR y autoservicio</p>
              <h1 className="mt-1 text-[18px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
                {payload?.settings.welcomeTitle ?? 'Bienvenido'}
              </h1>
              <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {payload?.restaurantName ?? 'Cargando restaurante'} · {payload?.table.name ?? `Mesa ${qrParams.tableNumber || '--'}`}
              </p>
            </div>
            <Badge variant="accent">Mesa {(payload?.table.number?.toString().padStart(2, '0') ?? qrParams.tableNumber) || '--'}</Badge>
          </div>
          <div className="mt-3 rounded-[12px] border px-3 py-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{message}</p>
          </div>
          <div className="mt-3 flex gap-2">
            <Button variant={tab === 'menu' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('menu')}>Menú del día</Button>
            <Button variant={tab === 'account' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('account')}>Revisar cuenta</Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {isLoading && (
            <Card>
              <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Cargando menú, cuenta y configuración QR de la mesa...</p>
            </Card>
          )}

          {!isLoading && !payload && (
            <Card>
              <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No fue posible abrir esta mesa desde el QR.</p>
            </Card>
          )}

          {!isLoading && payload && tab === 'menu' && (
            <div className="space-y-3">
              {publicMenu.length === 0 && (
                <Card>
                  <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay platos disponibles para mostrar en este momento.</p>
                </Card>
              )}
              {publicMenu.map((item) => {
                const inCart = cart.find((entry) => entry.item.id === item.id);
                return (
                  <div key={item.id} className="flex gap-3 rounded-[12px] border p-3" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                    <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-[8px]">
                      <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>{item.name}</p>
                      <p className="mt-0.5 text-[11px] line-clamp-2" style={{ color: 'var(--text-muted)' }}>{item.description}</p>
                      <p className="mt-1 text-[13px] font-bold" style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{formatCurrency(item.price)}</p>
                    </div>
                    <div className="flex flex-shrink-0 items-end">
                      {payload.settings.allowSelfOrder ? (
                        inCart ? (
                          <div className="flex items-center gap-1">
                            <button onClick={() => updateCartQuantity(item.id, -1)} className="flex h-6 w-6 items-center justify-center rounded-md border" style={{ borderColor: 'var(--border)' }}>
                              <IconMinus size={10} />
                            </button>
                            <span className="w-4 text-center text-[12px] font-bold" style={{ fontFamily: 'var(--font-mono)' }}>{inCart.quantity}</span>
                            <button onClick={() => addToCart(item.id)} className="flex h-6 w-6 items-center justify-center rounded-[7px] border" style={{ background: 'var(--accent-subtle)', borderColor: 'var(--accent-ring)', color: 'var(--accent)' }}>
                              <IconPlus size={10} />
                            </button>
                          </div>
                        ) : (
                          <button onClick={() => addToCart(item.id)} className="flex h-7 w-7 items-center justify-center rounded-[9px] border" style={{ background: 'var(--accent-subtle)', borderColor: 'var(--accent-ring)', color: 'var(--accent)' }}>
                            <IconPlus size={13} />
                          </button>
                        )
                      ) : (
                        <Badge variant="muted">Solo consulta</Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!isLoading && payload && tab === 'account' && (
            <div className="space-y-4">
              <Card>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Cuenta activa</p>
                      <p className="mt-1 text-[16px] font-semibold" style={{ color: 'var(--text-primary)' }}>{currentAccount ? `Pedido #${currentAccount.number}` : 'Sin cuenta abierta'}</p>
                    </div>
                    {currentAccount && (
                      <Badge variant={['payable', 'partially_paid'].includes(currentAccount.billingStatus) ? 'warning' : 'info'}>
                        {currentAccount.billingStatus === 'partially_paid'
                          ? `Abonado · saldo ${formatCurrency(currentAccount.balanceDue)}`
                          : currentAccount.billingStatus === 'payable' ? 'Por cobrar' : 'En curso'}
                      </Badge>
                    )}
                  </div>
                  {currentAccount ? (
                    <>
                      <div className="space-y-2">
                        {currentAccount.items.map((item) => (
                          <div key={item.id} className="flex items-center justify-between gap-3 rounded-[10px] px-3 py-2" style={{ background: 'var(--bg-card)' }}>
                            <div>
                              <p className="text-[12px] font-medium" style={{ color: 'var(--text-primary)' }}>{item.productName}</p>
                              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{item.quantity} x {formatCurrency(item.unitPrice)}</p>
                            </div>
                            <span className="text-[12px] font-semibold" style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{formatCurrency(item.subtotal)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                        <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}><span>Subtotal</span><span>{formatCurrency(currentAccount.subtotal)}</span></div>
                        <div className="mt-2 flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}><span>IVA</span><span>{formatCurrency(currentAccount.vat)}</span></div>
                        <div className="mt-2 flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}><span>Servicio</span><span>{formatCurrency(currentAccount.serving)}</span></div>
                        <div className="mt-3 flex items-center justify-between text-[14px] font-bold" style={{ color: 'var(--text-primary)' }}><span>Total actual</span><span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{formatCurrency(currentAccount.total)}</span></div>
                      </div>
                    </>
                  ) : (
                    <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Todavía no hay consumo registrado para esta mesa.</p>
                  )}
                </div>
              </Card>

              <div className="grid gap-2">
                <Button variant="secondary" disabled={isSubmitting || !payload.settings.allowCallWaiter} onClick={() => { void handleAlert('waiter'); }}>Llamar / pedir atención</Button>
                <Button variant="primary" disabled={isSubmitting || !payload.settings.allowViewAccount} onClick={() => { void handleAlert('account'); }}>Solicitar cobro</Button>
              </div>
            </div>
          )}
        </div>

        {!isLoading && payload && payload.settings.allowSelfOrder && cartCount > 0 && tab === 'menu' && (
          <div className="border-t px-4 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
            <div className="mb-2 flex items-center justify-between text-[12px]" style={{ color: 'var(--text-secondary)' }}>
              <span>{cartCount} productos en tu pedido</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{formatCurrency(cartTotal)}</span>
            </div>
            <Button variant="primary" fullWidth loading={isSubmitting} onClick={() => { void handleSendOrder(); }}>
              Enviar pedido a cocina y caja
            </Button>
          </div>
        )}
      </div>
    </PhoneFrame>
  );
}

function MobileMenuTab({ cart, setCart }: { cart: CartItem[]; setCart: React.Dispatch<React.SetStateAction<CartItem[]>> }) {
  const { tables, categories, menuItems, backendMessage, isSyncing, submitCartToTable } = useWaiter();
  const [category, setCategory] = useState<Category>(categories[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [isListeningSearch, setIsListeningSearch] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedTableId, setSelectedTableId] = useState('');
  const [submitMessage, setSubmitMessage] = useState('');
  const qrParams = useMemo(readQrParams, []);
  const qrEntryActive = qrParams.entry === 'qr';

  useEffect(() => {
    if (!categories.some((item) => item.id === category)) {
      setCategory(categories[0]?.id ?? '');
    }
  }, [categories, category]);

  const items = useMemo(() => {
    const query = search.trim().toLowerCase();
    return menuItems.filter((item) => (
      query ? true : item.category === category
    ) && (!query || [
      item.name,
      item.description,
      item.category,
      categories.find((entry) => entry.id === item.category)?.label ?? '',
      ...(item.tags ?? []),
      String(item.price),
    ].some((value) => value.toLowerCase().includes(query))));
  }, [categories, category, menuItems, search]);

  const canUseVoiceSearch = isVoiceSearchSupported();

  const handleVoiceSearch = () => {
    if (isListeningSearch) {
      return;
    }

    setSearchMessage('Escuchando búsqueda...');
    setIsListeningSearch(true);
    startVoiceSearch({
      onTranscript: (text) => {
        setSearch(text);
        setSearchMessage(`Buscando: ${text}`);
      },
      onEnd: () => setIsListeningSearch(false),
      onError: (message) => setSearchMessage(message),
    });
  };

  const addToCart = (id: string) => {
    const item = menuItems.find((menuItem) => menuItem.id === id);
    if (!item) {
      return;
    }

    setCart((prev) => {
      const existing = prev.find((entry) => entry.item.id === id);
      if (existing) {
        return prev.map((entry) => entry.item.id === id ? { ...entry, quantity: entry.quantity + 1 } : entry);
      }
      return [...prev, { item, quantity: 1 }];
    });
  };

  const total = cart.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0);
  const count = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const availableTables = tables.filter((table) => table.status === 'available' || table.status === 'occupied' || table.status === 'reserved');
  const selectedTable = availableTables.find((table) => table.id === selectedTableId) ?? null;

  useEffect(() => {
    if (!availableTables.some((table) => table.id === selectedTableId)) {
      const preferredTable = availableTables.find((table) => table.id === qrParams.tableId);
      setSelectedTableId(preferredTable?.id ?? availableTables[0]?.id ?? '');
    }
  }, [availableTables, qrParams.tableId, selectedTableId]);

  const submitOrder = async () => {
    if (!selectedTableId) {
      setSubmitMessage('Selecciona una mesa para enviar el pedido.');
      return;
    }

    const result = await submitCartToTable(selectedTableId, cart.map((line) => ({
      menuItemId: line.item.id,
      quantity: line.quantity,
    })), { sendToKitchen: true });

    setSubmitMessage(result.message);
    if (!result.ok) {
      return;
    }

    setCart([]);
    setCartOpen(false);
  };

  return (
    <div className="flex flex-col h-full relative">
      <div className="flex-shrink-0 px-4 pt-2 pb-3 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
        <h1 className="text-[18px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Menú</h1>
        {qrEntryActive && (
          <div className="mt-2 rounded-[12px] border px-3 py-2" style={{ borderColor: 'var(--accent)', background: 'var(--accent-subtle)' }}>
            <p className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
              Acceso por QR {qrParams.tableNumber ? `· Mesa ${qrParams.tableNumber.padStart(2, '0')}` : '· Servicio general'}
            </p>
            <p className="text-[10px] mt-1 leading-snug" style={{ color: 'var(--text-secondary)' }}>
              {qrParams.mode === 'account'
                ? 'Este acceso está orientado a revisar la cuenta y solicitar apoyo del personal.'
                : qrParams.mode === 'waiter'
                  ? 'Este acceso está orientado a pedir atención rápida y enviar consumo a la mesa seleccionada.'
                  : 'Explora el menú y arma un pedido ligado al contexto QR de esta mesa.'}
            </p>
          </div>
        )}
        {(backendMessage || submitMessage) && (
          <div className="mt-2 rounded-[12px] border px-3 py-2" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
            <p className="text-[11px] font-semibold" style={{ color: 'var(--warning)' }}>Sincronización operativa</p>
            <p className="text-[10px] mt-1 leading-snug" style={{ color: 'var(--warning)' }}>{backendMessage ?? submitMessage}</p>
          </div>
        )}
        <div className="mt-2">
          <div className="flex min-h-[42px] items-center gap-2 rounded-[14px] border px-3" style={{ background: 'var(--bg-card)', borderColor: isListeningSearch ? 'var(--accent)' : 'var(--border)', color: 'var(--text-primary)' }}>
            <IconSearch size={14} style={{ color: 'var(--text-muted)' }} />
            <div className="min-w-0 flex-1">
              <input
                className="w-full bg-transparent text-[13px] outline-none"
                style={{ color: 'var(--text-primary)' }}
                placeholder="Buscar plato, categoría o valor"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setSearchMessage('');
                }}
              />
            </div>
            {search && (
              <button type="button" onClick={() => setSearch('')} className="flex h-8 w-8 items-center justify-center rounded-[10px]" style={{ color: 'var(--text-muted)' }} title="Limpiar búsqueda">
                <IconX size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={handleVoiceSearch}
              disabled={!canUseVoiceSearch || isListeningSearch}
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[10px] transition-all disabled:opacity-50"
              style={{ background: isListeningSearch ? 'var(--accent-subtle)' : 'transparent', color: isListeningSearch ? 'var(--accent)' : 'var(--text-muted)' }}
              title={canUseVoiceSearch ? 'Buscar por voz' : 'Micrófono no disponible'}
            >
              <IconMic size={15} />
            </button>
          </div>
          {searchMessage && <p className="mt-1 text-[10px]" style={{ color: isListeningSearch ? 'var(--accent)' : 'var(--text-muted)' }}>{searchMessage}</p>}
        </div>
        <div className="flex max-w-full gap-2 mt-2 overflow-x-auto overscroll-x-contain pb-1 touch-pan-x">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id as Category)}
              className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all"
              style={{
                background: category === cat.id ? 'var(--accent-subtle)' : 'transparent',
                color: category === cat.id ? 'var(--accent)' : 'var(--text-muted)',
                borderColor: category === cat.id ? 'var(--accent-ring)' : 'var(--border)',
              }}
            >
              <span style={{ fontSize: 12 }}>{cat.emoji}</span>
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
        {search.trim() && (
          <p className="px-1 text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
            {items.length} resultado{items.length === 1 ? '' : 's'} en todo el menú
          </p>
        )}
        {items.map((item) => {
          const inCart = cart.find((entry) => entry.item.id === item.id);
          return (
            <div key={item.id} className="flex gap-3 rounded-[12px] border p-3" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
              <div className="flex-shrink-0 w-14 h-14 rounded-[8px] overflow-hidden">
                <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>{item.name}</p>
                <p className="text-[11px] mt-0.5 line-clamp-1" style={{ color: 'var(--text-muted)' }}>{item.description}</p>
                <p className="text-[13px] font-bold mt-1" style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{formatCurrency(item.price)}</p>
              </div>
              <div className="flex-shrink-0 flex items-end">
                {inCart ? (
                  <div className="flex items-center gap-1">
                    <button onClick={() => setCart((prev) => prev.map((entry) => entry.item.id === item.id ? { ...entry, quantity: Math.max(0, entry.quantity - 1) } : entry).filter((entry) => entry.quantity > 0))}
                      className="w-6 h-6 rounded-md border flex items-center justify-center" style={{ borderColor: 'var(--border)' }}>
                      <IconMinus size={10} />
                    </button>
                    <span className="text-[12px] font-bold w-4 text-center" style={{ fontFamily: 'var(--font-mono)' }}>{inCart.quantity}</span>
                    <button onClick={() => addToCart(item.id)} className="flex h-6 w-6 items-center justify-center rounded-[7px] border" style={{ background: 'var(--accent-subtle)', borderColor: 'var(--accent-ring)', color: 'var(--accent)' }}>
                      <IconPlus size={10} />
                    </button>
                  </div>
                ) : (
                  <button onClick={() => addToCart(item.id)} className="flex h-7 w-7 items-center justify-center rounded-[9px] border" style={{ background: 'var(--accent-subtle)', borderColor: 'var(--accent-ring)', color: 'var(--accent)' }}>
                    <IconPlus size={13} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {count > 0 && (
        <button
          onClick={() => setCartOpen(true)}
          className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-[11px] border px-4 py-3 text-[14px] font-semibold"
          style={{ background: 'var(--accent-subtle)', borderColor: 'var(--accent-ring)', color: 'var(--accent)', boxShadow: 'var(--shadow-sm)' }}
        >
          <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold" style={{ background: 'rgba(0,0,0,0.2)' }}>{count}</span>
          <span>Ver pedido</span>
          <span style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(total)}</span>
        </button>
      )}

      {cartOpen && (
        <div className="absolute inset-0 z-20 flex flex-col" style={{ background: 'var(--bg-overlay)' }} onClick={() => setCartOpen(false)}>
          <div className="flex-1" />
          <div className="rounded-t-[24px] border-t" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)' }} onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
              <h2 className="font-bold text-[16px]" style={{ fontFamily: 'var(--font-display)' }}>Tu pedido</h2>
              <button onClick={() => setCartOpen(false)} className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: 'var(--bg-card)' }}>
                <IconX size={14} />
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto px-4 py-3 space-y-3">
              {cart.map(({ item, quantity }) => (
                <div key={item.id} className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-[8px] overflow-hidden flex-shrink-0">
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1">
                    <p className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>{item.name}</p>
                    <p className="text-[11px]" style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{formatCurrency(item.price)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => setCart((prev) => prev.map((entry) => entry.item.id === item.id ? { ...entry, quantity: Math.max(0, entry.quantity - 1) } : entry).filter((entry) => entry.quantity > 0))}
                      className="w-6 h-6 rounded-md border flex items-center justify-center" style={{ borderColor: 'var(--border)' }}>
                      <IconMinus size={10} />
                    </button>
                    <span className="text-[12px] font-bold w-5 text-center" style={{ fontFamily: 'var(--font-mono)' }}>{quantity}</span>
                    <button onClick={() => addToCart(item.id)} className="flex h-6 w-6 items-center justify-center rounded-[7px] border" style={{ background: 'var(--accent-subtle)', borderColor: 'var(--accent-ring)', color: 'var(--accent)' }}>
                      <IconPlus size={10} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 pb-4">
              <div className="mb-3 rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                <Select
                  label="Enviar a mesa"
                  value={selectedTableId}
                  onChange={setSelectedTableId}
                  options={availableTables.map((table) => ({
                    value: table.id,
                    label: table.name ?? `Mesa ${table.number.toString().padStart(2, '0')}`,
                  }))}
                />
                {selectedTable && (
                  <div className="mt-3 rounded-[10px] border px-3 py-2" style={{ borderColor: selectedTable.status === 'reserved' ? 'var(--info)' : 'var(--border)', background: selectedTable.status === 'reserved' ? 'var(--info-bg)' : 'var(--bg-surface)' }}>
                    <p className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {selectedTable.status === 'reserved' ? 'Mesa reservada en revisión' : 'Mesa validada para tomar pedido'}
                    </p>
                    <p className="mt-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {selectedTable.status === 'reserved'
                        ? `Reserva para ${selectedTable.reservedFor || 'cliente pendiente'}${selectedTable.reservedAt ? ` · ${selectedTable.reservedAt}` : ''}`
                        : `${selectedTable.seats} puestos · ${selectedTable.locationType}`}
                    </p>
                  </div>
                )}
              </div>
              <div className="flex justify-between py-3 border-t font-bold text-[15px]" style={{ borderColor: 'var(--border)' }}>
                <span>Total</span>
                <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{formatCurrency(total)}</span>
              </div>
              <button
                onClick={() => { void submitOrder(); }}
                disabled={isSyncing || !selectedTableId}
                className="flex w-full items-center justify-center gap-2 rounded-[11px] border py-3 text-[14px] font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                style={{ background: 'var(--accent-subtle)', borderColor: 'var(--accent-ring)', color: 'var(--accent)' }}
              >
                <IconCheck size={16} /> Enviar a cocina
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MobileTablesTab() {
  const { session } = useAuth();
  const { tables, transferableWaiters, transferTable, requestBilling, markAlertRead, backendMessage, isSyncing, getTableDetail } = useWaiter();
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedTargetWaiterId, setSelectedTargetWaiterId] = useState('');
  const [detailMessage, setDetailMessage] = useState('');
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof getTableDetail>> | null>(null);

  const statusColor: Record<TableStatus, string> = {
    available: 'var(--success)',
    occupied: 'var(--warning)',
    reserved: 'var(--info)',
    cleaning: 'var(--text-muted)',
  };
  const statusLabel: Record<TableStatus, string> = {
    available: 'disponible',
    occupied: 'ocupada',
    reserved: 'reservada',
    cleaning: 'limpieza',
  };

  const loadTableDetail = async (tableId: string) => {
    setIsLoadingDetail(true);
    try {
      const payload = await getTableDetail(tableId);
      setDetail(payload);
      setSelectedTableId(tableId);
      setSelectedTargetWaiterId('');
      setDetailMessage('');
    } catch (error) {
      setDetailMessage(error instanceof Error ? error.message : 'No se pudo cargar el detalle operativo de la mesa.');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleTransfer = async () => {
    if (!selectedTableId || !selectedTargetWaiterId) {
      setDetailMessage('Selecciona un mesero destino para transferir la mesa.');
      return;
    }

    const result = await transferTable(selectedTableId, selectedTargetWaiterId);
    setDetailMessage(result.message);
    if (result.ok) {
      await loadTableDetail(selectedTableId);
    }
  };

  const handleRequestBilling = async () => {
    const activeOrderId = detail?.activeOrder?.id;
    if (!activeOrderId) {
      setDetailMessage('La mesa no tiene una cuenta activa para solicitar el cobro.');
      return;
    }

    const result = await requestBilling(activeOrderId);
    setDetailMessage(result.message);
  };

  const canManageAll = session?.user.actor === 'administrador';
  const waiterOptions = transferableWaiters
    .filter((user) => canManageAll || user.name !== detail?.table.waiter)
    .map((user) => ({ value: user.id, label: `${user.name}${user.shiftLabel ? ` · ${user.shiftLabel}` : ''}` }));

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-4 pt-4 pb-2 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-[18px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Mesas</h1>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>Toca una mesa para ver alertas, cuentas y transferencias.</p>
          </div>
          <Badge variant="accent">{tables.length}</Badge>
        </div>
        {(backendMessage || detailMessage) && (
          <div className="mt-2 rounded-[12px] border px-3 py-2" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
            <p className="text-[10px] leading-snug" style={{ color: 'var(--warning)' }}>{detailMessage || backendMessage}</p>
          </div>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2.5 p-4">
        {tables.map((table) => (
          <button
            key={table.id}
            onClick={() => { void loadTableDetail(table.id); }}
            className="rounded-[12px] border p-3 flex flex-col items-center gap-2 text-center hover:brightness-105 transition-all"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            <p className="text-[16px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{table.number.toString().padStart(2, '0')}</p>
            <span className="w-2 h-2 rounded-full" style={{ background: statusColor[table.status] }} />
            <p className="text-[10px] capitalize" style={{ color: statusColor[table.status] }}>{statusLabel[table.status]}</p>
            {table.activeAlerts && table.activeAlerts.length > 0 && <Badge variant="warning" size="sm">{table.activeAlerts.length} alertas</Badge>}
          </button>
        ))}
      </div>

      <Modal open={Boolean(selectedTableId)} onClose={() => setSelectedTableId(null)} title={detail ? detail.table.name ?? `Mesa ${detail.table.number.toString().padStart(2, '0')}` : 'Mesa'} width={420}>
        <div className="p-4 space-y-4">
          {isLoadingDetail && <Card><p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Cargando detalle de la mesa...</p></Card>}
          {!isLoadingDetail && detail && (
            <>
              <Card>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Atención actual</p>
                      <p className="mt-1 text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>{detail.table.waiter ?? 'Sin asignar'}</p>
                    </div>
                    <Badge variant={detail.activeOrder ? 'warning' : 'success'}>{detail.activeOrder ? 'Servicio activo' : 'Libre'}</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-[10px] px-3 py-2" style={{ background: 'var(--bg-surface)' }}>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Listos</p>
                      <p className="mt-1 text-[15px] font-bold" style={{ color: 'var(--text-primary)' }}>{detail.kitchenSummary.readyCount}</p>
                    </div>
                    <div className="rounded-[10px] px-3 py-2" style={{ background: 'var(--bg-surface)' }}>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>En preparación</p>
                      <p className="mt-1 text-[15px] font-bold" style={{ color: 'var(--text-primary)' }}>{detail.kitchenSummary.preparingCount}</p>
                    </div>
                  </div>
                </div>
              </Card>

              <Card>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <IconUsers size={16} />
                    <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>Transferir mesa</p>
                  </div>
                  <Select options={[{ value: '', label: 'Selecciona un mesero destino' }, ...waiterOptions]} value={selectedTargetWaiterId} onChange={setSelectedTargetWaiterId} label="Mesero destino" />
                  <Button fullWidth variant="secondary" disabled={isSyncing || waiterOptions.length === 0} onClick={() => { void handleTransfer(); }}>
                    Transferir mesa
                  </Button>
                </div>
              </Card>

              <Card>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <IconBell size={16} />
                    <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>Alertas de la mesa</p>
                  </div>
                  {detail.serviceAlerts.length === 0 ? (
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>No hay alertas abiertas para esta mesa.</p>
                  ) : (
                    <div className="space-y-2">
                      {sortOperationalAlerts(detail.serviceAlerts).map((alert) => (
                        <MobileAlertCard
                          key={alert.id}
                          alert={alert}
                          actionLabel="Atendida"
                          onAction={alert.source === 'qr' ? () => { void markAlertRead(alert.id); } : undefined}
                        />
                      ))}
                    </div>
                  )}
                  <Button fullWidth disabled={isSyncing || detail.activeOrder?.status !== 'served'} onClick={() => { void handleRequestBilling(); }}>
                    Solicitar cobro
                  </Button>
                </div>
              </Card>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}

function MobileOrdersTab() {
  const { activeOrders, alerts, backendMessage, isSyncing, splitOrder, getKitchenStatus, sendToKitchen, markOrderPickedUp, markOrderServed, createAdditionalAccount, activateAccount, markAlertRead } = useWaiter();
  const [selectedOrder, setSelectedOrder] = useState<PosOrder | null>(null);
  const [selectedLineId, setSelectedLineId] = useState('');
  const [splitQuantity, setSplitQuantity] = useState('1');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [kitchenStatus, setKitchenStatus] = useState<Awaited<ReturnType<typeof getKitchenStatus>> | null>(null);
  const [localMessage, setLocalMessage] = useState('');

  useEffect(() => {
    if (!selectedOrder) {
      setKitchenStatus(null);
      return;
    }

    void (async () => {
      try {
        const payload = await getKitchenStatus(selectedOrder.id);
        setKitchenStatus(payload);
      } catch (error) {
        setLocalMessage(error instanceof Error ? error.message : 'No se pudo cargar el estado de cocina.');
      }
    })();
  }, [getKitchenStatus, selectedOrder]);

  const activeAccounts = selectedOrder ? activeOrders.filter((order) => order.tableId === selectedOrder.tableId) : [];
  const selectedLine = selectedOrder?.items.find((item) => item.id === selectedLineId);
  const sortedAlerts = useMemo(() => sortOperationalAlerts(alerts), [alerts]);
  const deliveryOrders = useMemo(() => activeOrders.filter((order) => order.status === 'ready' || order.status === 'picked_up'), [activeOrders]);

  useEffect(() => {
    if (!selectedOrder) {
      return;
    }

    const refreshedOrder = activeOrders.find((order) => order.id === selectedOrder.id) ?? null;
    if (!refreshedOrder) {
      setSelectedOrder(null);
      return;
    }

    if (refreshedOrder !== selectedOrder) {
      setSelectedOrder(refreshedOrder);
    }
  }, [activeOrders, selectedOrder]);

  const handleSplit = async () => {
    if (!selectedOrder || !selectedLineId) {
      setLocalMessage('Selecciona una línea del pedido para dividirla.');
      return;
    }

    const quantity = Math.max(1, Number.parseInt(splitQuantity, 10) || 1);
    const result = await splitOrder(selectedOrder.id, {
      targetAccountId: selectedAccountId || undefined,
      items: [{ itemId: selectedLineId, quantity }],
    });
    setLocalMessage(result.message);
    if (result.ok) {
      setSelectedLineId('');
      setSplitQuantity('1');
      setSelectedAccountId('');
      setSelectedOrder(result.result?.sourceOrder ?? null);
    }
  };

  const handleSendToKitchen = async (orderId: string) => {
    const result = await sendToKitchen(orderId);
    setLocalMessage(result.message);
  };

  const handleMarkServed = async (orderId: string) => {
    const result = await markOrderServed(orderId);
    setLocalMessage(result.message);
  };

  const handleMarkPickedUp = async (orderId: string) => {
    const result = await markOrderPickedUp(orderId);
    setLocalMessage(result.message);
  };

  const handleCreateAccount = async (orderId: string) => {
    const result = await createAdditionalAccount(orderId);
    setLocalMessage(result.message);
    if (result.ok && result.order) {
      setSelectedAccountId(result.order.id);
    }
  };

  const handleSelectAccount = async (orderId: string, accountId: string) => {
    const result = await activateAccount(orderId, accountId);
    setLocalMessage(result.message);
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-4 pt-4 pb-2 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-[18px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Mis pedidos</h1>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>Seguimiento operativo de pedidos activos del rol mesero: cocina, listo y entregado.</p>
          </div>
          <Badge variant="accent">{activeOrders.length}</Badge>
        </div>
        {(backendMessage || localMessage) && (
          <div className="mt-2 rounded-[12px] border px-3 py-2" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
            <p className="text-[10px] leading-snug" style={{ color: 'var(--warning)' }}>{localMessage || backendMessage}</p>
          </div>
        )}
      </div>

      <div className="p-4 space-y-3">
        {deliveryOrders.length > 0 && (
          <Card>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <IconBell size={16} />
                  <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>Pedidos para entregar</p>
                </div>
                <Badge variant="success" size="sm">{deliveryOrders.length}</Badge>
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Retira el pedido de cocina y confirma cuando lo entregues en la mesa. Caja recibirá el aviso al confirmar la entrega.</p>
              <div className="space-y-2">
                {deliveryOrders.map((order) => (
                  <div key={order.id} className="rounded-[10px] border px-3 py-3" style={{ borderColor: 'var(--success)', background: 'var(--success-bg)' }}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>Pedido #{order.number}</p>
                        <p className="mt-1 text-[10px]" style={{ color: 'var(--text-secondary)' }}>Mesa {order.tableNumber ?? '-'} · {order.items.length} ítems · {order.guests} comensales</p>
                        <p className="mt-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>Asignado a: {order.waiter}</p>
                      </div>
                      <Button size="xs" variant="secondary" disabled={isSyncing} onClick={() => {
                        void (order.status === 'ready' ? handleMarkPickedUp(order.id) : handleMarkServed(order.id));
                      }}>
                        {order.status === 'ready' ? 'Retirar de cocina' : 'Entregar en mesa'}
                      </Button>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--success)' }}>
                        {order.status === 'ready' ? 'Listo en cocina' : 'Retirado de cocina'}
                      </span>
                      <button onClick={() => setSelectedOrder(order)} className="text-[10px] font-semibold" style={{ color: 'var(--accent)' }}>
                        Ver detalle
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}

        {alerts.length > 0 && (
          <Card>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <IconWarning size={16} />
                <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>Alertas operativas</p>
              </div>
              {sortedAlerts.slice(0, 4).map((alert) => (
                <MobileAlertCard
                  key={alert.id}
                  alert={alert}
                  actionLabel={alert.source !== 'kitchen' ? 'Atendida' : undefined}
                  onAction={alert.source !== 'kitchen'
                      ? () => { void markAlertRead(alert.id); }
                      : undefined}
                />
              ))}
            </div>
          </Card>
        )}

        {activeOrders.map((order) => (
          <button key={order.id} onClick={() => setSelectedOrder(order)} className="w-full text-left rounded-[12px] border p-3.5" style={{ background: order.status === 'ready' ? 'var(--success-bg)' : 'var(--bg-card)', borderColor: order.status === 'ready' ? 'var(--success)' : 'var(--border)' }}>
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[14px] font-bold" style={{ color: 'var(--text-primary)' }}>Pedido #{order.number}</p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Mesa {order.tableNumber ?? '-'} · {order.items.length} ítems</p>
                <p className="mt-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>Mesero asignado: {order.waiter}</p>
              </div>
              <span className="px-2 py-1 rounded-full text-[11px] font-semibold" style={{
              background: order.status === 'ready' || order.status === 'picked_up' ? 'var(--success-bg)' : order.status === 'preparing' ? 'var(--warning-bg)' : order.status === 'open' ? 'var(--accent-subtle)' : 'var(--bg-surface)',
              color: order.status === 'ready' || order.status === 'picked_up' ? 'var(--success)' : order.status === 'preparing' ? 'var(--warning)' : order.status === 'open' ? 'var(--accent)' : 'var(--text-muted)',
              }}>{order.status === 'open' ? 'Abierto' : order.status === 'preparing' ? 'Preparando' : order.status === 'ready' ? 'Listo' : order.status === 'picked_up' ? 'Retirado' : 'Entregado'}</span>
            </div>
            <div className="flex justify-between items-center mt-2.5">
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{order.guests} comensales</span>
              <span className="font-bold text-[14px]" style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{formatCurrency(order.total)}</span>
            </div>
          </button>
        ))}
        {activeOrders.length === 0 && (
          <div className="rounded-[12px] border p-4 text-center" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
            <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>No hay pedidos activos en este momento.</p>
          </div>
        )}
      </div>

      <Modal open={Boolean(selectedOrder)} onClose={() => setSelectedOrder(null)} title={selectedOrder ? `Pedido #${selectedOrder.number}` : 'Pedido'} width={430}>
        <div className="p-4 space-y-4">
          {selectedOrder && (
            <>
              <Card>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Estado de cocina</p>
                      <p className="mt-1 text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>{kitchenStatus?.status ?? selectedOrder.status}</p>
                    </div>
                    <Badge variant="info">{selectedOrder.accountLabel}</Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-[10px] px-3 py-2" style={{ background: 'var(--bg-surface)' }}>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Pend.</p>
                      <p className="mt-1 text-[14px] font-bold" style={{ color: 'var(--text-primary)' }}>{kitchenStatus?.pendingCount ?? 0}</p>
                    </div>
                    <div className="rounded-[10px] px-3 py-2" style={{ background: 'var(--bg-surface)' }}>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Prep.</p>
                      <p className="mt-1 text-[14px] font-bold" style={{ color: 'var(--text-primary)' }}>{kitchenStatus?.preparingCount ?? 0}</p>
                    </div>
                    <div className="rounded-[10px] px-3 py-2" style={{ background: 'var(--bg-surface)' }}>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Listos</p>
                      <p className="mt-1 text-[14px] font-bold" style={{ color: 'var(--text-primary)' }}>{kitchenStatus?.readyCount ?? 0}</p>
                    </div>
                  </div>
                  <div className="grid gap-2">
                    {selectedOrder.status === 'open' && (
                      <Button fullWidth onClick={() => { void handleSendToKitchen(selectedOrder.id); }} disabled={isSyncing || selectedOrder.items.length === 0}>
                        {selectedOrder.kitchenSentAt ? 'Reenviar a cocina' : 'Enviar a cocina'}
                      </Button>
                    )}
                    {selectedOrder.status === 'ready' && (
                      <Button fullWidth variant="secondary" onClick={() => { void handleMarkPickedUp(selectedOrder.id); }} disabled={isSyncing}>
                        Retirar de cocina
                      </Button>
                    )}
                    {selectedOrder.status === 'picked_up' && (
                      <Button fullWidth variant="secondary" onClick={() => { void handleMarkServed(selectedOrder.id); }} disabled={isSyncing}>
                        Marcar entregado en mesa
                      </Button>
                    )}
                  </div>
                </div>
              </Card>

              <Card>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <IconShoppingCart size={16} />
                    <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>Dividir cuenta</p>
                  </div>
                  <div className="space-y-2">
                    {selectedOrder.items.map((item) => (
                      <button key={item.id} onClick={() => setSelectedLineId(item.id)} className="w-full rounded-[10px] px-3 py-2 text-left" style={{ background: selectedLineId === item.id ? 'var(--accent-subtle)' : 'var(--bg-surface)' }}>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>{item.productName}</p>
                            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{item.quantity} unidades</p>
                          </div>
                          <span className="text-[11px] font-semibold" style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{formatCurrency(item.subtotal)}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Select options={[{ value: '', label: 'Crear cuenta nueva' }, ...activeAccounts.filter((order) => order.id !== selectedOrder.id).map((order) => ({ value: order.id, label: order.accountLabel }))]} value={selectedAccountId} onChange={setSelectedAccountId} label="Cuenta destino" />
                    <div className="flex flex-col gap-1">
                      <label className="text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>Cantidad</label>
                      <input value={splitQuantity} onChange={(event) => setSplitQuantity(event.target.value)} className="rounded-[10px] border px-3 py-2 text-[13px] outline-none" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} />
                    </div>
                  </div>
                  {selectedLine && (
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Disponible para mover: {selectedLine.quantity} unidad(es).</p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" onClick={() => { void handleCreateAccount(selectedOrder.id); }} disabled={isSyncing}>Nueva cuenta</Button>
                    <Button onClick={() => { void handleSplit(); }} disabled={isSyncing || !selectedLineId}>Dividir ahora</Button>
                  </div>
                </div>
              </Card>

              <Card>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <IconKitchen size={16} />
                    <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>Cuentas de la mesa</p>
                  </div>
                  <div className="space-y-2">
                    {activeAccounts.map((account) => (
                      <div key={account.id} className="rounded-[10px] px-3 py-2 flex items-center justify-between gap-2" style={{ background: 'var(--bg-surface)' }}>
                        <div>
                          <p className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>{account.accountLabel}</p>
                          <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{formatCurrency(account.total)}</p>
                        </div>
                        <Button size="xs" variant={account.id === selectedOrder.id ? 'primary' : 'secondary'} onClick={() => { void handleSelectAccount(selectedOrder.id, account.id); }}>
                          {account.id === selectedOrder.id ? 'Activa' : 'Seleccionar'}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}

function MobileProfileTab() {
  const { session, signOut } = useAuth();
  const { activeOrders, alerts, tables } = useWaiter();
  const { notifyResult } = useNotifications();
  const servedGuests = activeOrders.reduce((sum, order) => sum + order.guests, 0);
  const [apiBaseInput, setApiBaseInput] = useState(() => getStoredMobileApiBase() || suggestLocalApiBase());
  const [isTestingApi, setIsTestingApi] = useState(false);

  const saveApiBase = () => {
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

  const resetApiBase = () => {
    clearStoredMobileApiBase();
    setApiBaseInput(suggestLocalApiBase());
    notifyResult({ ok: true, message: 'Se restauró la detección automática del nodo local.' }, { successTitle: 'Configuración restablecida' });
  };

  const testApiBase = async () => {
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
    <div className="flex-1 overflow-y-auto">
      <div className="px-4 pt-4 pb-4 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
        <h1 className="text-[18px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Perfil</h1>
      </div>
      <div className="p-4 space-y-4">
        <div className="flex flex-col items-center py-6 gap-3">
          <div className="w-20 h-20 rounded-full flex items-center justify-center font-bold text-[24px]" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
            {session?.user.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() ?? '??'}
          </div>
          <div className="text-center">
            <p className="font-bold text-[16px]" style={{ color: 'var(--text-primary)' }}>{session?.user.name ?? 'Operador'}</p>
            <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>{session?.user.roleName ?? 'Mesero'}{session?.user.shiftLabel ? ` · ${session.user.shiftLabel}` : ''}</p>
          </div>
        </div>
        <div className="rounded-[12px] border divide-y overflow-hidden" style={{ borderColor: 'var(--border)' }}>
          {[
            `Mesas visibles: ${tables.length}`,
            `Pedidos activos: ${activeOrders.length}`,
            `Alertas abiertas: ${alerts.length}`,
            `Comensales atendidos: ${servedGuests}`,
          ].map((item) => (
            <div key={item} className="flex justify-between items-center px-4 py-3" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
              <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>{item.split(':')[0]}</span>
              <span className="font-semibold text-[13px]" style={{ color: 'var(--text-primary)' }}>{item.split(':')[1]?.trim()}</span>
            </div>
          ))}
        </div>
        <Card>
          <div className="space-y-3">
            <div>
              <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>Backend del restaurante</p>
              <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                En la APK puedes apuntar a la IP Wi-Fi del PC principal o a una URL pública segura del backend. Ejemplo local: 192.168.100.176
              </p>
            </div>
            <Input
              label="IP o URL del backend"
              value={apiBaseInput}
              onChange={(event) => setApiBaseInput(event.target.value)}
              placeholder="192.168.100.176 o https://api.tu-dominio.com/api"
              helper={`Base activa actual: ${resolveApiBase()}`}
            />
            <div className="rounded-[10px] border px-3 py-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Cómo conecta la APK</p>
              <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Si usas el nodo local, el teléfono y el PC deben compartir red. Si usas un backend expuesto por Internet, la URL pública debe terminar en /api y responder /health.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <Button variant="secondary" fullWidth onClick={() => { void testApiBase(); }} loading={isTestingApi}>Probar conexión</Button>
              <Button variant="primary" fullWidth onClick={saveApiBase}>Guardar nodo y recargar</Button>
              <Button variant="ghost" fullWidth onClick={resetApiBase} style={{ border: '1px solid var(--border)', borderColor: 'var(--border)' }}>Usar detección automática</Button>
            </div>
          </div>
        </Card>
        <Button variant="secondary" fullWidth onClick={() => { void signOut(); }}>Cerrar sesión</Button>
      </div>
    </div>
  );
}

export default function MobileWaiterScreen({ publicAccess = false }: { publicAccess?: boolean }) {
  if (publicAccess) {
    return <PublicQrScreen />;
  }

  const { tables, alerts } = useWaiter();
  const { mobileTab: tab, setMobileTab: setTab } = useNavigation();
  const [cart, setCart] = useState<CartItem[]>([]);
  const cartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const qrParams = useMemo(readQrParams, []);

  useEffect(() => primeMobileAudio(), []);

  useEffect(() => {
    if (qrParams.entry !== 'qr') {
      return;
    }

    if (qrParams.mode === 'account') {
      setTab('orders');
      return;
    }

    setTab('menu');
  }, [qrParams.entry, qrParams.mode, setTab]);

  const tabs = [
    { id: 'menu', label: 'Menú', icon: <IconHome size={20} /> },
    { id: 'tables', label: 'Mesas', icon: <IconTable size={20} />, badge: tables.filter((table) => table.activeAlerts && table.activeAlerts.length > 0).length },
    { id: 'orders', label: 'Pedidos', icon: <IconClock size={20} />, badge: alerts.length },
    { id: 'profile', label: 'Perfil', icon: <IconUser size={20} /> },
  ] as const;

  return (
    <PhoneFrame responsive>
      <div className="flex-1 overflow-hidden flex flex-col">
        {tab === 'menu' && <MobileMenuTab cart={cart} setCart={setCart} />}
        {tab === 'tables' && <MobileTablesTab />}
        {tab === 'orders' && <MobileOrdersTab />}
        {tab === 'profile' && <MobileProfileTab />}
      </div>

      <div className="absolute bottom-0 left-0 right-0 flex border-t" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)', height: 72 }}>
        {tabs.map((tabItem) => {
          const active = tab === tabItem.id;
          return (
            <button key={tabItem.id} onClick={() => setTab(tabItem.id as MobileTab)} className="flex-1 flex flex-col items-center justify-center gap-1 relative transition-colors" style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}>
              <div className="relative">
                {tabItem.id === 'menu' && cartCount > 0 && (
                  <span className="absolute -top-1 -right-2 w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold" style={{ background: 'var(--error)', color: '#fff' }}>{cartCount}</span>
                )}
                {'badge' in tabItem && tabItem.badge > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center text-[8px] font-bold" style={{ background: 'var(--warning)', color: '#fff' }}>{tabItem.badge}</span>
                )}
                {tabItem.icon}
              </div>
              <span className="text-[9px] font-medium">{tabItem.label}</span>
            </button>
          );
        })}
      </div>
    </PhoneFrame>
  );
}