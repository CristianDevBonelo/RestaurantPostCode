import { useEffect, useMemo, useState } from 'react';
import type { PosOrder, PosOrderStatus } from '../types';
import { useMenu } from '../menu';
import { useOperations } from '../operations';
import { useAuth } from '../auth';
import { Badge, Button, Card } from '../components/ui';
import { IconClock, IconCheck, IconWarning } from '../components/Icons';

type KitchenStatus = 'open' | 'preparing' | 'ready' | 'served';

const COLUMNS: { id: KitchenStatus; label: string; badge: 'warning' | 'info' | 'success' | 'muted'; helper: string }[] = [
  { id: 'open', label: 'Abierto', badge: 'warning', helper: 'Pendientes por iniciar' },
  { id: 'preparing', label: 'Preparando', badge: 'info', helper: 'En producción activa' },
  { id: 'ready', label: 'Listo', badge: 'success', helper: 'Esperando entrega' },
  { id: 'served', label: 'Entregado', badge: 'muted', helper: 'Entregado en mesa por mesero' },
];

function formatElapsedLabel(minutes: number) {
  if (minutes < 60) {
    return `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);
  const restMinutes = minutes % 60;
  return `${hours}h ${restMinutes}m`;
}

function getOrderTone(order: PosOrder, elapsed: number) {
  if (order.status === 'ready') {
    return {
      label: 'Listo para entregar',
      badge: 'success' as const,
      borderColor: 'var(--success)',
      background: 'var(--success-bg)',
      textColor: 'var(--success)',
    };
  }


  if (elapsed > 25 && order.status !== 'served') {
    return {
      label: 'Requiere atención',
      badge: 'warning' as const,
      borderColor: 'var(--warning)',
      background: 'var(--warning-bg)',
      textColor: 'var(--warning)',
    };
  }

  if (order.status === 'preparing') {
    return {
      label: 'En marcha',
      badge: 'info' as const,
      borderColor: 'var(--border)',
      background: 'var(--bg-surface)',
      textColor: 'var(--text-secondary)',
    };
  }

  return {
    label: 'Pendiente',
    badge: 'muted' as const,
    borderColor: 'var(--border)',
    background: 'var(--bg-surface)',
    textColor: 'var(--text-secondary)',
  };
}

function elapsedMin(value: string) {
  return Math.round((Date.now() - new Date(value).getTime()) / 60000);
}

function OrderCard({ order, categoryByItemId, onAdvance }: { order: PosOrder; categoryByItemId: Map<string, string>; onAdvance: () => void }) {
  const elapsed = elapsedMin(order.openedAt);
  const isLate = elapsed > 25 && order.status !== 'served';
  const nextLabel = order.status === 'open' ? 'Iniciar preparación' : order.status === 'preparing' ? 'Marcar listo' : '';
  const tone = getOrderTone(order, elapsed);
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <Card
      className="flex flex-col gap-4"
      style={{
        background: 'color-mix(in srgb, var(--bg-card) 82%, var(--bg-surface) 18%)',
        borderColor: isLate ? tone.borderColor : 'var(--border)',
        boxShadow: isLate ? 'var(--shadow-xs)' : 'none',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[18px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
            Pedido #{order.number}
            </p>
            <Badge variant={tone.badge}>{tone.label}</Badge>
          </div>
          <p className="mt-1 text-[12px]" style={{ color: 'var(--text-muted)' }}>
            Mesa {order.tableNumber} · {order.waiter}
          </p>
        </div>
        <div className="shrink-0 flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-medium"
          style={{ background: tone.background, color: tone.textColor }}>
          {isLate && <IconWarning size={13} style={{ color: tone.textColor } as React.CSSProperties} />}
          <div className="flex items-center gap-1">
            <IconClock size={11} />
            {formatElapsedLabel(elapsed)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0 rounded-[12px] border px-3 py-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
          <p className="text-[10px] uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Items</p>
          <p className="mt-1 text-[16px] font-bold" style={{ color: 'var(--text-primary)' }}>{itemCount}</p>
        </div>
        <div className="min-w-0 rounded-[12px] border px-3 py-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
          <p className="text-[10px] uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Comensales</p>
          <p className="mt-1 text-[16px] font-bold" style={{ color: 'var(--text-primary)' }}>{order.guests}</p>
        </div>
        <div className="col-span-2 min-w-0 rounded-[12px] border px-3 py-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
          <p className="text-[10px] uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Estado</p>
          <p className="mt-1 text-[13px] font-semibold leading-snug break-words" style={{ color: tone.textColor }}>{tone.label}</p>
        </div>
      </div>

      <div className="space-y-2 rounded-[14px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
        {order.items.map((item) => (
          <div key={item.id} className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex min-w-6 h-6 rounded-[8px] items-center justify-center text-[11px] font-bold flex-shrink-0"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>{item.quantity}</span>
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="text-[13px] font-medium leading-snug" style={{ color: 'var(--text-primary)' }}>{item.productName}</p>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>{categoryByItemId.get(item.menuItemId) ?? 'menú del día'}</p>
            </div>
          </div>
        ))}
      </div>

      {order.notes && (
        <div className="rounded-[12px] border px-3 py-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
          <p className="text-[10px] uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Nota de servicio</p>
          <p className="mt-1 text-[12px]" style={{ color: 'var(--text-primary)' }}>{order.notes}</p>
        </div>
      )}

      {nextLabel && (
        <Button variant={order.status === 'ready' ? 'secondary' : 'primary'} size="sm" fullWidth onClick={onAdvance}>
          <IconCheck size={13} /> {nextLabel}
        </Button>
      )}
    </Card>
  );
}

export default function KitchenScreen() {
  const { can } = useAuth();
  const { menuItems } = useMenu();
  const { activeOrders, changeOrderStatus, isSyncing, backendMessage } = useOperations();
  const [activeStatus, setActiveStatus] = useState<KitchenStatus>('open');
  const [isCompact, setIsCompact] = useState(() => {
    if (typeof window === 'undefined') {
      return false;
    }

    return window.innerWidth < 1180;
  });

  const categoryByItemId = useMemo(() => {
    return new Map(menuItems.map((item) => [item.id, item.category]));
  }, [menuItems]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const handleResize = () => {
      setIsCompact(window.innerWidth < 1180);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const advance = (order: PosOrder) => {
    if (!can('kitchen.advance')) {
      return;
    }

    const nextStatus = order.status === 'open'
      ? 'preparing'
      : order.status === 'preparing'
        ? 'ready'
        : null;

    if (!nextStatus) {
      return;
    }

    void changeOrderStatus(order.id, nextStatus);
  };

  const totalPending = activeOrders.filter((order) => order.status === 'open').length;
  const totalPreparing = activeOrders.filter((order) => order.status === 'preparing').length;
  const totalReady = activeOrders.filter((order) => order.status === 'ready').length;
  const totalServed = activeOrders.filter((order) => order.status === 'served').length;
  const avgTime = activeOrders.length > 0 ? Math.round(activeOrders.reduce((sum, order) => sum + elapsedMin(order.openedAt), 0) / activeOrders.length) : 0;
  const longestWait = activeOrders.length > 0 ? Math.max(...activeOrders.map((order) => elapsedMin(order.openedAt))) : 0;
  const groupedOrders = useMemo(() => {
    return COLUMNS.reduce<Record<KitchenStatus, PosOrder[]>>((accumulator, column) => {
      accumulator[column.id] = activeOrders.filter((order) => order.status === column.id);
      return accumulator;
    }, {
      open: [],
      preparing: [],
      ready: [],
      served: [],
    });
  }, [activeOrders]);
  const activeColumn = COLUMNS.find((column) => column.id === activeStatus) ?? COLUMNS[0];
  const activeColumnOrders = groupedOrders[activeStatus];

  useEffect(() => {
    if (!isCompact) {
      return;
    }

    if (groupedOrders[activeStatus].length > 0) {
      return;
    }

    const fallbackColumn = COLUMNS.find((column) => groupedOrders[column.id].length > 0);
    if (fallbackColumn) {
      setActiveStatus(fallbackColumn.id);
    }
  }, [activeStatus, groupedOrders, isCompact]);

  return (
    <div className="app-scroll flex-1" style={{ background: 'var(--bg-base)' }}>
      <div className="flex-shrink-0 border-b px-4 py-5 sm:px-6 sm:py-6" style={{ borderColor: 'var(--border)', background: 'linear-gradient(180deg, var(--bg-surface) 0%, color-mix(in srgb, var(--bg-surface) 82%, var(--bg-base) 18%) 100%)' }}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: 'var(--text-muted)' }}>Centro de producción</p>
            <h1 className="mt-2 text-[24px] font-bold leading-tight sm:text-[28px]" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Panel de cocina</h1>
            <p className="mt-2 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
              Vista operativa más limpia para priorizar pedidos, tiempos y próximos pasos sin distracciones visuales.
            </p>
          </div>
          <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-3">
            <Card className="min-w-0" style={{ background: 'var(--bg-base)' }}>
              <p className="text-[10px] uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Activos</p>
              <p className="mt-2 text-[26px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{activeOrders.length}</p>
            </Card>
            <Card className="min-w-0" style={{ background: 'var(--bg-base)' }}>
              <p className="text-[10px] uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Listos</p>
              <p className="mt-2 text-[26px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{totalReady}</p>
            </Card>
            <Card className="min-w-0" style={{ background: 'var(--bg-base)' }}>
              <p className="text-[10px] uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Promedio</p>
              <p className="mt-2 text-[26px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{formatElapsedLabel(avgTime)}</p>
            </Card>
          </div>
        </div>
        <div className="mt-5 grid gap-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <Card style={{ background: 'var(--bg-base)' }}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={totalReady > 0 ? 'success' : 'muted'}>{totalReady} listos</Badge>
              <Badge variant={totalPreparing > 0 ? 'info' : 'muted'}>{totalPreparing} preparando</Badge>
              <Badge variant={totalPending > 0 ? 'warning' : 'muted'}>{totalPending} abiertos</Badge>
              <Badge variant={totalServed > 0 ? 'accent' : 'muted'}>{totalServed} entregados</Badge>
              <Badge variant={longestWait > 25 ? 'warning' : 'muted'}>Mayor espera: {formatElapsedLabel(longestWait)}</Badge>
            </div>
            <p className="mt-3 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
              {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Cocina termina en listo. Mesero confirma entregado y caja cobra después.
            </p>
          </Card>
          <Card style={{ background: 'var(--bg-base)' }}>
            <p className="text-[10px] uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Criterio visual</p>
            <p className="mt-2 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
              El color intenso ahora solo aparece cuando un pedido está listo o requiere atención. El resto permanece neutro para leer más rápido.
            </p>
          </Card>
        </div>
        {backendMessage && (
          <div className="mt-4 rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
            <p className="text-[12px] font-semibold" style={{ color: 'var(--warning)' }}>Sincronización de cocina</p>
            <p className="text-[11px] mt-1" style={{ color: 'var(--warning)' }}>{backendMessage}</p>
          </div>
        )}
      </div>

      {isCompact ? (
        <div className="px-4 py-4 sm:px-6">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {COLUMNS.map((column) => {
                  const count = groupedOrders[column.id].length;
                  const active = activeStatus === column.id;
                  return (
                    <button
                      key={column.id}
                      type="button"
                      onClick={() => setActiveStatus(column.id)}
                      className="rounded-[18px] border px-3 py-3 text-left transition-all"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        background: active ? 'var(--accent-subtle)' : 'var(--bg-surface)',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                        boxShadow: active ? 'var(--shadow-xs)' : 'none',
                      }}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em]">{column.label}</p>
                      <p className="mt-2 text-[20px] font-bold" style={{ fontFamily: 'var(--font-display)', color: active ? 'var(--accent)' : 'var(--text-primary)' }}>{count}</p>
                      <p className="mt-1 text-[11px] leading-snug" style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}>{column.helper}</p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 rounded-[18px] border" style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--bg-surface) 90%, var(--bg-base) 10%)' }}>
                <div className="border-b px-4 py-4" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>Estado activo</p>
                      <h2 className="mt-1 text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{activeColumn.label}</h2>
                      <p className="mt-1 text-[12px]" style={{ color: 'var(--text-secondary)' }}>{activeColumn.helper}</p>
                    </div>
                    <Badge variant={activeColumn.badge}>{activeColumnOrders.length}</Badge>
                  </div>
                </div>

                <div className="space-y-3 p-4">
                  {activeColumnOrders.length === 0 ? (
                    <div className="rounded-[16px] border border-dashed px-4 py-10 text-center" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)', background: 'var(--bg-base)' }}>
                      <p className="text-[12px]">No hay pedidos en {activeColumn.label.toLowerCase()}.</p>
                    </div>
                  ) : activeColumnOrders.map((order) => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      categoryByItemId={categoryByItemId}
                      onAdvance={() => advance(order)}
                    />
                  ))}
                </div>
              </div>
        </div>
      ) : (
        <div className="overflow-x-auto p-6">
              <div className="grid items-start gap-4 xl:grid-cols-4" style={{ minWidth: 980 }}>
                {COLUMNS.map(col => {
                  const colOrders = groupedOrders[col.id];
                  return (
                    <div key={col.id} className="flex flex-col rounded-[18px] border" style={{ background: 'color-mix(in srgb, var(--bg-surface) 88%, var(--bg-base) 12%)', borderColor: 'var(--border)' }}>
                      <div className="border-b px-4 py-4" style={{ borderColor: 'var(--border)' }}>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[14px]" style={{ color: 'var(--text-primary)' }}>{col.label}</p>
                            <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>{col.helper}</p>
                          </div>
                          <Badge variant={col.badge}>{colOrders.length}</Badge>
                        </div>
                        <div className="mt-3 h-1 rounded-full" style={{ background: 'var(--bg-base)' }}>
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${activeOrders.length > 0 ? Math.max((colOrders.length / activeOrders.length) * 100, colOrders.length > 0 ? 10 : 0) : 0}%`,
                              background: col.badge === 'success'
                                ? 'var(--success)'
                                : col.badge === 'info'
                                  ? 'var(--info)'
                                  : col.badge === 'warning'
                                    ? 'var(--warning)'
                                    : 'var(--border-strong)',
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col gap-3 p-4">
                        {colOrders.length === 0 ? (
                          <div className="flex min-h-[180px] flex-1 items-center justify-center rounded-[16px] border border-dashed px-4 text-center" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)', background: 'var(--bg-base)' }}>
                            <p className="text-[12px]">No hay pedidos en {col.label.toLowerCase()}.</p>
                          </div>
                        ) : colOrders.map((order) => (
                          <OrderCard
                            key={order.id}
                            order={order}
                            categoryByItemId={categoryByItemId}
                            onAdvance={() => advance(order)}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
        </div>
      )}
    </div>
  );
}
