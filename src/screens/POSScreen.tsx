import { useEffect, useState, useMemo } from 'react';
import type { Category, MenuItem, PosOrder, Table } from '../types';
import { MENU_TABS } from '../data';
import { IconSearch, IconPlus, IconMinus, IconQR, IconBell, IconUsers, IconPercent, IconX, IconChevronRight, IconMic } from '../components/Icons';
import { Button, Badge, Avatar, Input, Modal } from '../components/ui';
import { formatCurrency } from '../currency';
import { useAuth } from '../auth';
import { useMenu } from '../menu';
import { useOperationalSettings } from '../operational-settings';
import { useOperations } from '../operations';
import { isVoiceSearchSupported, startVoiceSearch } from '../voice-search';

function printReceipt(order: PosOrder, settings: { restaurantName: string; currencyCode: string }, table: Table | null) {
  if (typeof window === 'undefined') {
    return;
  }

  const printable = window.open('', '_blank', 'width=420,height=760');
  if (!printable) {
    return;
  }

  const lines = order.items.map((item) => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px dashed #ddd6cb;">
        <div style="font-size:12px;font-weight:700;color:#111;">${item.productName}</div>
        <div style="font-size:10px;color:#6f6a63;">${item.quantity} x ${formatCurrency(item.unitPrice)}</div>
      </td>
      <td style="padding:8px 0;border-bottom:1px dashed #ddd6cb;text-align:right;font-size:12px;font-weight:700;color:#111;">${formatCurrency(item.subtotal)}</td>
    </tr>
  `).join('');

  printable.document.write(`<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>Recibo ${order.number}</title>
      <style>
        body { margin: 0; padding: 24px; background: #f4f0ea; font-family: 'Segoe UI', Arial, sans-serif; }
        .actions { position: sticky; top: 0; z-index: 10; display: flex; gap: 10px; justify-content: center; margin: 0 auto 14px; max-width: 360px; padding: 10px 0; background: #f4f0ea; }
        .actions button { min-height: 44px; border: 1px solid #cfc6b8; border-radius: 12px; padding: 0 16px; font-size: 13px; font-weight: 800; color: #111; background: #fffdfa; }
        .actions .primary { border-color: #c9963a; color: #fff; background: #c9963a; }
        .ticket { width: 360px; margin: 0 auto; background: #fffdfa; border: 1px solid #dfd7cc; border-radius: 18px; overflow: hidden; box-shadow: 0 18px 44px rgba(0,0,0,0.16); }
        .head { padding: 22px; background: linear-gradient(180deg, #ffffff 0%, #f7f2ea 100%); border-bottom: 1px solid #e9e1d6; }
        .brand { font-size: 22px; font-weight: 900; color: #111; }
        .sub { margin-top: 6px; font-size: 11px; color: #6f6a63; line-height: 1.45; }
        .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 18px 22px; }
        .meta-card { border: 1px solid #ece4d9; border-radius: 12px; padding: 10px 12px; background: #fcfaf6; }
        .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.14em; color: #8a8277; }
        .value { margin-top: 6px; font-size: 13px; font-weight: 700; color: #111; }
        .items { padding: 0 22px 16px; }
        table { width: 100%; border-collapse: collapse; }
        .totals { padding: 0 22px 22px; }
        .row { display: flex; justify-content: space-between; gap: 12px; margin-top: 7px; font-size: 12px; color: #333; }
        .row.total { margin-top: 12px; padding-top: 12px; border-top: 2px solid #111; font-size: 18px; font-weight: 900; color: #111; }
        .foot { padding: 16px 22px 24px; background: #fcfaf6; border-top: 1px solid #ece4d9; font-size: 11px; color: #6f6a63; line-height: 1.5; }
        @media (max-width: 480px) { body { padding: 12px; } .actions, .ticket { width: 100%; max-width: 360px; } }
        @media print { body { padding: 0; background: #fff; } .actions { display: none; } .ticket { width: auto; margin: 0; border: none; border-radius: 0; box-shadow: none; } }
      </style>
    </head>
    <body>
      <div class="actions">
        <button type="button" class="primary" onclick="window.print()">Imprimir</button>
        <button type="button" onclick="window.close(); if (!window.closed) { history.back(); }">Cerrar</button>
      </div>
      <div class="ticket">
        <div class="head">
          <div class="brand">${settings.restaurantName}</div>
          <div class="sub">Recibo POS local<br/>${new Date(order.paidAt ?? new Date().toISOString()).toLocaleString('es-CO')}<br/>Impresión automática posterior al cobro.</div>
        </div>
        <div class="meta">
          <div class="meta-card"><div class="label">Pedido</div><div class="value">#${order.number}</div></div>
          <div class="meta-card"><div class="label">Cuenta</div><div class="value">${order.accountLabel}</div></div>
          <div class="meta-card"><div class="label">Mesa</div><div class="value">${table?.name ?? (order.tableNumber ? `Mesa ${String(order.tableNumber).padStart(2, '0')}` : 'Servicio general')}</div></div>
          <div class="meta-card"><div class="label">Mesero</div><div class="value">${order.waiter}</div></div>
        </div>
        <div class="items"><table><tbody>${lines}</tbody></table></div>
        <div class="totals">
          <div class="row"><span>Subtotal</span><span>${formatCurrency(order.subtotal)}</span></div>
          <div class="row"><span>Descuento</span><span>-${formatCurrency(order.discountAmount)}</span></div>
          <div class="row"><span>IVA</span><span>${formatCurrency(order.vat)}</span></div>
          <div class="row"><span>Servicio</span><span>${formatCurrency(order.serving)}</span></div>
          <div class="row"><span>Cobro fijo</span><span>${formatCurrency(order.flatTotal)}</span></div>
          <div class="row total"><span>Total</span><span>${formatCurrency(order.total)}</span></div>
        </div>
        <div class="foot">Estado final: pedido cerrado automáticamente.<br/>Documento emitido en ${settings.currencyCode} desde el nodo local del restaurante.</div>
      </div>
      <script>window.onload = () => { setTimeout(() => window.print(), 250); };</script>
    </body>
  </html>`);
  printable.document.close();
}

function CategoryPill({ id, label, emoji, active, onClick }: { id: string; label: string; emoji: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium border transition-all duration-150 whitespace-nowrap"
      style={{
        background: active ? 'var(--bg-card)' : 'transparent',
        borderColor: active ? 'var(--border-strong)' : 'var(--border)',
        color: active ? 'var(--text-primary)' : 'var(--text-muted)',
      }}
    >
      <span style={{ fontSize: 14 }}>{emoji}</span>
      {label}
    </button>
  );
}

function ProductCard({ item, onAdd }: { item: MenuItem; onAdd: () => void }) {
  return (
    <div
      className="flex gap-3 rounded-[14px] border p-3 relative"
      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
    >
      <div className="flex-shrink-0 rounded-[10px] overflow-hidden" style={{ width: 80, height: 80 }}>
        <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
      </div>
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="flex items-start gap-1">
            <p className="text-[13px] font-semibold leading-snug" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{item.name}</p>
            {item.popular && <Badge variant="accent" size="sm">✦</Badge>}
          </div>
          <p className="text-[11px] mt-0.5 line-clamp-2" style={{ color: 'var(--text-muted)' }}>{item.description}</p>
        </div>
        <div className="flex items-center justify-between mt-1">
          <div>
            <span className="text-[14px] font-bold" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
              {formatCurrency(item.price)}
            </span>
            {item.originalPrice && (
              <span className="ml-1 text-[11px] line-through" style={{ color: 'var(--text-muted)' }}>
                {formatCurrency(item.originalPrice)}
              </span>
            )}
          </div>
        </div>
      </div>
      <button
        onClick={onAdd}
        className="absolute bottom-3 right-3 h-10 w-10 rounded-xl flex items-center justify-center transition-all duration-150 hover:brightness-110 active:scale-95 touch-manipulation"
        style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
      >
        <IconPlus size={14} />
      </button>
    </div>
  );
}

interface OrderPanelProps {
  accounts: PosOrder[];
  activeAccountId: string | null;
  onSelectAccount: (orderId: string) => void;
  items: { id: string; productName: string; unitPrice: number; quantity: number; subtotal: number }[];
  guests: number;
  onSetGuests: (n: number) => void;
  onQtyChange: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onCloseOrder: () => void;
  orderNum: number;
  waiter: string;
  subtotal: number;
  vat: number;
  serving: number;
  flatTotal: number;
  total: number;
  vatLabel: string;
  servingLabel: string;
  billingStatusLabel: string;
  discountAmount: number;
  discountSummary: string;
  canCloseOrder: boolean;
  isClosingOrder: boolean;
  onCreateNewAccount: () => void;
  isCreatingAccount: boolean;
  onApplyDiscount: (input: { discountCode?: string; discountType: 'percent' | 'fixed'; discountValue: number }) => void;
  isApplyingDiscount: boolean;
  onSettlePayment: () => void;
  isSettlingPayment: boolean;
  canEditOrder: boolean;
  canApplyDiscount: boolean;
  canSplitAccount: boolean;
  canSettlePayment: boolean;
  operationalStatusLabel: string;
  isSettlementEnabled: boolean;
  layout?: 'side' | 'billing';
}

function OrderPanel({ accounts, activeAccountId, onSelectAccount, items, guests, onSetGuests, onQtyChange, onRemove, onCloseOrder, orderNum, waiter, subtotal, vat, serving, flatTotal, total, vatLabel, servingLabel, billingStatusLabel, discountAmount, discountSummary, canCloseOrder, isClosingOrder, onCreateNewAccount, isCreatingAccount, onApplyDiscount, isApplyingDiscount, onSettlePayment, isSettlingPayment, canEditOrder, canApplyDiscount, canSplitAccount, canSettlePayment, operationalStatusLabel, isSettlementEnabled, layout = 'side' }: OrderPanelProps) {
  const isBillingLayout = layout === 'billing';

  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountCode, setDiscountCode] = useState('');
  const [discountMode, setDiscountMode] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('0');

  useEffect(() => {
    if (!discountOpen) {
      setDiscountCode('');
      setDiscountMode('percent');
      setDiscountValue('0');
    }
  }, [discountOpen]);

  return (
    <div
      className={`flex min-h-0 w-full flex-col overflow-hidden ${isBillingLayout ? 'mx-auto max-w-[880px] rounded-[20px] border' : 'h-full xl:w-[var(--order-panel-w)] xl:flex-shrink-0'}`}
      style={{ background: 'var(--bg-surface)', borderColor: isBillingLayout ? 'var(--border)' : undefined }}
    >
      {/* Header */}
      <div className="px-5 pt-4 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
        {isBillingLayout && (
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Facturación</p>
              <p className="mt-1 text-[12px]" style={{ color: 'var(--text-secondary)' }}>Gestiona cuentas, descuentos y cobro final sin mezclarlo con el catálogo.</p>
            </div>
            <Badge variant={isSettlementEnabled ? 'warning' : 'info'}>{isSettlementEnabled ? 'Lista para cobrar' : 'En consumo'}</Badge>
          </div>
        )}
        {accounts.length > 0 && (
          <div className="flex items-center gap-2 mb-3 overflow-x-auto">
            {accounts.map((account) => (
              <button
                key={account.id}
                onClick={() => onSelectAccount(account.id)}
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold border whitespace-nowrap transition-all"
                style={{
                  background: activeAccountId === account.id ? 'var(--accent)' : 'transparent',
                  color: activeAccountId === account.id ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  borderColor: activeAccountId === account.id ? 'transparent' : 'var(--border)',
                }}
              >
                {account.accountLabel}
              </button>
            ))}
          </div>
        )}
        {isSettlementEnabled && (
          <div className="mb-3 rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
            <p className="text-[12px] font-semibold" style={{ color: 'var(--warning)' }}>Cuenta habilitada para cobro</p>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--warning)' }}>El mesero ya confirmó entrega en mesa. Caja o administrador pueden liquidar la cuenta cuando el cliente lo solicite.</p>
          </div>
        )}
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-[16px]" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
            Pedido #{orderNum}
          </h2>
          {items.length > 0 && (
            <Badge variant="accent">{items.reduce((s,i) => s + i.quantity, 0)} ítems</Badge>
          )}
        </div>
        <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-muted)' }}>Detalle del pedido</p>
        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>por {waiter}</p>
        <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>Estado operativo: {operationalStatusLabel}</p>
        <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>Estado de cobro: {billingStatusLabel}</p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Items */}
        <div className="px-4 py-3 space-y-0.5">
          {items.length === 0 && (
            <div className="flex flex-col items-center justify-center h-32 gap-2">
              <span style={{ fontSize: 32 }}>🍽️</span>
              <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>Aún no hay productos</p>
            </div>
          )}
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-2 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <button onClick={() => onRemove(item.id)} disabled={!canEditOrder} className="flex-shrink-0 opacity-30 hover:opacity-70 transition-opacity disabled:opacity-20 disabled:cursor-not-allowed">
                <IconX size={12} />
              </button>
              <p className="flex-1 text-[13px] font-medium truncate" style={{ color: 'var(--text-primary)' }}>{item.productName}</p>
              <div className="flex items-center gap-1.5">
                <button onClick={() => onQtyChange(item.id, -1)} disabled={!canEditOrder}
                  className="w-5 h-5 rounded flex items-center justify-center border transition-colors hover:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                  <IconMinus size={10} />
                </button>
                <span className="text-[12px] font-semibold w-4 text-center" style={{ fontFamily: 'var(--font-mono)' }}>{item.quantity}</span>
                <button onClick={() => onQtyChange(item.id, 1)} disabled={!canEditOrder}
                  className="w-5 h-5 rounded flex items-center justify-center border transition-colors hover:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                  <IconPlus size={10} />
                </button>
              </div>
              <div className="text-right ml-1" style={{ minWidth: 54 }}>
                <p className="text-[12px] font-bold" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                  {formatCurrency(item.subtotal)}
                </p>
                {item.quantity > 1 && (
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>@ {formatCurrency(item.unitPrice)}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Flat fee / guests */}
        <div className="px-4 py-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Cobro fijo</span>
              <IconUsers size={14} style={{ color: 'var(--text-muted)' } as React.CSSProperties} />
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => onSetGuests(Math.max(1, guests - 1))} disabled={!canEditOrder}
                className="w-6 h-6 rounded border flex items-center justify-center transition-colors hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                <IconMinus size={10} />
              </button>
              <span className="text-[13px] font-semibold w-5 text-center" style={{ fontFamily: 'var(--font-mono)' }}>{guests}</span>
              <button onClick={() => onSetGuests(guests + 1)} disabled={!canEditOrder}
                className="w-6 h-6 rounded border flex items-center justify-center transition-colors hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                <IconPlus size={10} />
              </button>
            </div>
          </div>
        </div>

        {/* Totals */}
        <div className="px-4 py-3 border-t space-y-1.5" style={{ borderColor: 'var(--border)' }}>
          {[
            { label: 'Subtotal', value: formatCurrency(subtotal) },
            { label: discountSummary, value: `-${formatCurrency(discountAmount)}` },
            { label: vatLabel, value: formatCurrency(vat) },
            { label: servingLabel, value: formatCurrency(serving) },
            { label: `Cobro fijo × ${guests} comensales`, value: formatCurrency(flatTotal) },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between gap-3 text-[12px]">
              <span style={{ color: 'var(--text-muted)' }}>{label}</span>
              <span className="text-right" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>{value}</span>
            </div>
          ))}
          <div className="flex justify-between items-baseline pt-2 mt-1 border-t" style={{ borderColor: 'var(--border)' }}>
            <span className="text-[14px] font-bold" style={{ color: 'var(--text-primary)' }}>Total:</span>
            <span className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
              {formatCurrency(total)}
            </span>
          </div>
        </div>

      </div>

      {/* Actions */}
      <div className="flex-shrink-0 border-t px-4 pb-4 pt-3 space-y-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
        <button
          onClick={() => setDiscountOpen(true)}
          disabled={!canApplyDiscount}
          className="w-full flex items-center justify-between px-4 py-2.5 rounded-[12px] border text-[13px] font-semibold transition-all hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ borderColor: 'var(--accent)', color: 'var(--accent)', background: 'transparent' }}
        >
          <div className="flex items-center gap-2">
            <IconPercent size={14} />
            Aplicar descuento
          </div>
          <IconChevronRight size={14} />
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={onCreateNewAccount} disabled={isCreatingAccount || !canCloseOrder || !canSplitAccount} className="min-h-[48px] px-3 py-2 rounded-[12px] text-[13px] font-semibold border hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: 'transparent', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
            {isCreatingAccount ? 'Creando...' : 'Nueva cuenta'}
          </button>
          <button className="min-h-[48px] px-3 py-2 rounded-[12px] text-[13px] font-semibold hover:brightness-110 transition-all"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
            Cuenta actual
          </button>
        </div>
        <Button variant="primary" fullWidth onClick={onSettlePayment} loading={isSettlingPayment} disabled={!isSettlementEnabled || !canSettlePayment}>
          Cobrar cuenta
        </Button>
      </div>

      {/* Discount Modal */}
      {discountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'var(--bg-overlay)' }} onClick={() => setDiscountOpen(false)}>
          <div className="rounded-[20px] border p-6 w-72" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)', boxShadow: 'var(--shadow-xl)' }} onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-[16px] mb-4" style={{ fontFamily: 'var(--font-display)' }}>Aplicar descuento</h3>
            <Input label="Código de descuento" placeholder="VERANO25" value={discountCode} onChange={(event) => setDiscountCode(event.target.value)} />
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button
                onClick={() => setDiscountMode('percent')}
                className="py-2 rounded-[10px] border text-[12px] font-semibold"
                style={{ background: discountMode === 'percent' ? 'var(--accent-subtle)' : 'transparent', borderColor: 'var(--border)', color: discountMode === 'percent' ? 'var(--accent)' : 'var(--text-secondary)' }}
              >
                Porcentaje
              </button>
              <button
                onClick={() => setDiscountMode('fixed')}
                className="py-2 rounded-[10px] border text-[12px] font-semibold"
                style={{ background: discountMode === 'fixed' ? 'var(--accent-subtle)' : 'transparent', borderColor: 'var(--border)', color: discountMode === 'fixed' ? 'var(--accent)' : 'var(--text-secondary)' }}
              >
                Valor fijo
              </button>
            </div>
            <div className="mt-3">
              <Input label={discountMode === 'percent' ? 'Porcentaje de descuento' : 'Valor descuento en COP'} value={discountValue} onChange={(event) => setDiscountValue(event.target.value)} type="number" />
            </div>
            <div className="flex gap-2 mt-4">
              <Button variant="ghost" fullWidth onClick={() => setDiscountOpen(false)}>Cancelar</Button>
              <Button variant="primary" fullWidth loading={isApplyingDiscount} onClick={() => {
                const rawValue = Number.parseFloat(discountValue || '0');
                onApplyDiscount({
                  discountCode: discountCode.trim() || undefined,
                  discountType: discountMode,
                  discountValue: discountMode === 'percent' ? rawValue / 100 : rawValue,
                });
                setDiscountOpen(false);
              }}>Aplicar</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function POSScreen() {
  const { can, actor } = useAuth();
  const { menuItems, categories, backendMessage, usingFallbackData } = useMenu();
  const { settings } = useOperationalSettings();
  const { tables, activeOrders, selectedTable, activeOrder, visibleAccounts, selectedAccountId, selectTable, selectAccount, isSyncing, backendMessage: operationsBackendMessage, addItemToActiveOrder, addItemToTableOrder, createNewAccountForActiveOrder, applyDiscountToActiveOrder, settleActiveOrderPayment, changeActiveOrderItemQuantity, removeItemFromActiveOrder, setActiveOrderGuests, closeTableOrder } = useOperations();
  const [activeTab, setActiveTab] = useState('Menú 01');
  const [activeCategory, setActiveCategory] = useState<Category>(categories[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [isListeningSearch, setIsListeningSearch] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const [pendingItem, setPendingItem] = useState<MenuItem | null>(null);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [isApplyingDiscount, setIsApplyingDiscount] = useState(false);
  const [isSettlingPayment, setIsSettlingPayment] = useState(false);
  const [desktopSection, setDesktopSection] = useState<'menu' | 'billing'>('menu');

  useEffect(() => {
    if (!categories.some((category) => category.id === activeCategory)) {
      setActiveCategory(categories[0]?.id ?? '');
    }
  }, [activeCategory, categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter(item =>
      (q ? true : item.category === activeCategory) &&
      (!q || [
        item.name,
        item.description,
        item.category,
        categories.find((category) => category.id === item.category)?.label ?? '',
        ...(item.tags ?? []),
        String(item.price),
      ].some((value) => value.toLowerCase().includes(q)))
    );
  }, [activeCategory, categories, menuItems, search]);

  const availableTables = useMemo(() => tables.filter((table) => table.status !== 'cleaning'), [tables]);
  const canCreateOrder = can('order.create');
  const canEditOrder = can('order.edit');
  const canApplyDiscount = can('order.discount');
  const canSplitAccount = can('order.split-account');
  const canSettlePayment = can('order.pay');
  const canCloseCurrentOrder = can('order.close') && Boolean(activeOrder && selectedTable);
  const isServiceRole = actor === 'mesero';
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
    if (!canCreateOrder && !canEditOrder) {
      return;
    }

    if (selectedTable && activeOrder) {
      void addItemToActiveOrder(id);
      return;
    }

    setPendingItem(menuItems.find((item) => item.id === id) ?? null);
  };

  const assignItemToTable = (table: Table) => {
    if (!pendingItem) {
      return;
    }

    void addItemToTableOrder(table.id, pendingItem.id);
    setPendingItem(null);
  };

  const qtyChange = (id: string, delta: number) => {
    void changeActiveOrderItemQuantity(id, delta);
  };

  const removeItem = (id: string) => {
    void removeItemFromActiveOrder(id);
  };

  const closeCurrentOrder = () => {
    if (!selectedTable) {
      return;
    }
    void closeTableOrder(selectedTable.id);
  };

  const handleCreateNewAccount = async () => {
    setIsCreatingAccount(true);
    try {
      await createNewAccountForActiveOrder();
    } finally {
      setIsCreatingAccount(false);
    }
  };

  const handleApplyDiscount = async (input: { discountCode?: string; discountType: 'percent' | 'fixed'; discountValue: number }) => {
    setIsApplyingDiscount(true);
    try {
      await applyDiscountToActiveOrder(input);
    } finally {
      setIsApplyingDiscount(false);
    }
  };

  const handleSettlePayment = async () => {
    if (!activeOrder || activeOrder.status !== 'served') {
      return;
    }

    setIsSettlingPayment(true);
    try {
      const orderSnapshot = activeOrder;
      const result = await settleActiveOrderPayment();
      if (result.ok) {
        printReceipt(result.order ?? orderSnapshot, settings, selectedTable);
      }
    } finally {
      setIsSettlingPayment(false);
    }
  };

  const operationalStatusLabel = activeOrder?.status === 'served'
    ? 'Entregado en mesa'
    : activeOrder?.status === 'ready'
      ? 'Listo para entregar'
      : activeOrder?.status === 'preparing'
        ? 'En preparación'
        : 'Abierto';

  const billingStatusLabel = activeOrder?.billingStatus === 'paid'
    ? 'Pagado'
    : activeOrder?.billingStatus === 'payable'
      ? 'Por cobrar'
      : 'En consumo';
  const isSettlementEnabled = activeOrder?.status === 'served' && activeOrder?.billingStatus === 'payable';
  const ordersOpen = useMemo(() => activeOrders.filter((order) => order.status === 'open'), [activeOrders]);
  const ordersPreparing = useMemo(() => activeOrders.filter((order) => order.status === 'preparing'), [activeOrders]);
  const ordersReady = useMemo(() => activeOrders.filter((order) => order.status === 'ready'), [activeOrders]);
  const ordersPayable = useMemo(() => activeOrders.filter((order) => order.status === 'served' && order.billingStatus === 'payable'), [activeOrders]);
  const pendingOperationalOrders = useMemo(() => (
    activeOrders
      .filter((order) => ['open', 'preparing', 'ready'].includes(order.status) || (order.status === 'served' && order.billingStatus === 'payable'))
      .sort((a, b) => new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime())
  ), [activeOrders]);

  const focusOrderInBilling = (order: PosOrder) => {
    if (!order.tableId) {
      return;
    }

    setDesktopSection('billing');
    selectTable(order.tableId);
    selectAccount(order.id);
  };

  const showDesktopBillingModule = desktopSection === 'billing';

  const vatLabel = `IVA, ${Math.round((activeOrder?.vatRate ?? settings.vatRate) * 100)}%`;
  const servingLabel = `Servicio, ${Math.round((activeOrder?.servingFeeRate ?? settings.servingFeeRate) * 100)}%`;
  const discountSummary = activeOrder?.discountAmount ? `Descuento${activeOrder.discountCode ? ` · ${activeOrder.discountCode}` : ''}` : 'Descuento';

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden xl:flex-row" style={{ background: 'var(--bg-base)' }}>
      {/* Main content */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Tab bar */}
        <div className="flex-shrink-0 flex items-end border-b gap-0 overflow-x-auto px-5"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
          {MENU_TABS.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="px-4 py-3 text-[13px] font-medium border-b-2 transition-all duration-150 whitespace-nowrap"
              style={{
                borderBottomColor: activeTab === tab ? 'var(--accent)' : 'transparent',
                color: activeTab === tab ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              {tab}
            </button>
          ))}
          {/* Spacer + top-right icons */}
          <div className="flex-1" />
          <div className="hidden xl:flex items-center gap-2 pb-2 pr-4">
            <button
              onClick={() => setDesktopSection('menu')}
              className="rounded-[12px] border px-3 py-2 text-[12px] font-semibold transition-all"
              style={{
                borderColor: desktopSection === 'menu' ? 'var(--accent)' : 'var(--border)',
                background: desktopSection === 'menu' ? 'var(--accent-subtle)' : 'transparent',
                color: desktopSection === 'menu' ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              Menú
            </button>
            <button
              onClick={() => setDesktopSection('billing')}
              className="rounded-[12px] border px-3 py-2 text-[12px] font-semibold transition-all"
              style={{
                borderColor: desktopSection === 'billing' ? 'var(--accent)' : (isSettlementEnabled ? 'var(--warning)' : 'var(--border)'),
                background: desktopSection === 'billing' ? 'var(--accent-subtle)' : 'transparent',
                color: desktopSection === 'billing' ? 'var(--accent)' : (isSettlementEnabled ? 'var(--warning)' : 'var(--text-secondary)'),
              }}
            >
              Facturación{isSettlementEnabled ? ' lista' : ''}
            </button>
          </div>
          <div className="flex items-center gap-3 pb-2">
            <button className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors hover:brightness-110" style={{ color: 'var(--text-muted)' }}>
              <IconQR size={18} />
            </button>
            <button className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors hover:brightness-110 relative" style={{ color: 'var(--text-muted)' }}>
              <IconBell size={18} />
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full" style={{ background: 'var(--error)' }} />
            </button>
            <Avatar name="Albert F" size={28} />
          </div>
        </div>

        {/* Categories + search */}
        <div className={`flex-shrink-0 px-5 pt-4 pb-3 items-center justify-between gap-4 flex-wrap border-b ${showDesktopBillingModule ? 'hidden xl:hidden' : 'flex'}`} style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
          {(backendMessage || operationsBackendMessage) && (
            <div className="w-full mb-3 rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
              <p className="text-[12px] font-semibold" style={{ color: 'var(--warning)' }}>
                {usingFallbackData ? 'Trabajando con catálogo de respaldo' : 'No se pudo sincronizar con el backend local'}
              </p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--warning)' }}>{operationsBackendMessage ?? backendMessage}</p>
            </div>
          )}
          {selectedTable && (
            <div className="w-full mb-1">
              <p className="text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                Atendiendo mesa {selectedTable.number.toString().padStart(2, '0')} · {selectedTable.seats} puestos
              </p>
            </div>
          )}
          {isServiceRole && (
            <div className="w-full mb-1 rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--info)', background: 'var(--info-bg)' }}>
              <p className="text-[12px] font-semibold" style={{ color: 'var(--info)' }}>Vista de servicio</p>
              <p className="mt-1 text-[11px]" style={{ color: 'var(--info)' }}>Desde este rol priorizas selección de mesa y carga del pedido. El cobro y los descuentos quedan reservados para caja o administrador.</p>
            </div>
          )}
          <div className="min-w-0 w-full">
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-2" style={{ color: 'var(--text-muted)' }}>Categorías</p>
            <div className="flex max-w-full gap-2 overflow-x-auto overscroll-x-contain pb-1 touch-pan-x">
              {categories.map(cat => (
                <CategoryPill
                  key={cat.id}
                  {...cat}
                  active={activeCategory === cat.id}
                  onClick={() => setActiveCategory(cat.id as Category)}
                />
              ))}
            </div>
          </div>
          <div className="flex-shrink-0 w-full sm:w-auto">
            <div className="flex min-h-[44px] w-full max-w-[360px] items-center gap-2 rounded-[14px] border px-3" style={{ background: 'var(--bg-card)', borderColor: isListeningSearch ? 'var(--accent)' : 'var(--border)', color: 'var(--text-primary)' }}>
              <IconSearch size={15} style={{ color: 'var(--text-muted)' }} />
              <input
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none"
                placeholder="Buscar plato, categoría, etiqueta o valor"
                value={search}
                onChange={e => {
                  setSearch(e.target.value);
                  setSearchMessage('');
                }}
                style={{ color: 'var(--text-primary)' }}
              />
              {search && (
                <button type="button" onClick={() => setSearch('')} className="flex h-8 w-8 items-center justify-center rounded-[10px]" style={{ color: 'var(--text-muted)' }} title="Limpiar búsqueda">
                  <IconX size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={handleVoiceSearch}
                disabled={!canUseVoiceSearch || isListeningSearch}
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[10px] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                style={{ background: isListeningSearch ? 'var(--accent-subtle)' : 'transparent', color: isListeningSearch ? 'var(--accent)' : 'var(--text-muted)' }}
                title={canUseVoiceSearch ? 'Buscar por voz' : 'Micrófono no disponible'}
              >
                <IconMic size={16} />
              </button>
            </div>
            {searchMessage && <p className="mt-1 text-[11px]" style={{ color: isListeningSearch ? 'var(--accent)' : 'var(--text-muted)' }}>{searchMessage}</p>}
          </div>
        </div>

        {/* Product grid */}
        <div className="app-scroll flex-1 px-5 py-4">
          {showDesktopBillingModule ? (
            <div className="hidden xl:block">
              <div className="mb-4 rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Control de estados en caja</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant={ordersOpen.length > 0 ? 'warning' : 'muted'}>Abiertos {ordersOpen.length}</Badge>
                  <Badge variant={ordersPreparing.length > 0 ? 'info' : 'muted'}>Preparando {ordersPreparing.length}</Badge>
                  <Badge variant={ordersReady.length > 0 ? 'success' : 'muted'}>Listos {ordersReady.length}</Badge>
                  <Badge variant={ordersPayable.length > 0 ? 'accent' : 'muted'}>Por cobrar {ordersPayable.length}</Badge>
                </div>
                <p className="mt-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>Selecciona un pedido pendiente para abrirlo directamente en facturación.</p>
                {pendingOperationalOrders.length === 0 ? (
                  <div className="mt-3 rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                    <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay pedidos pendientes por cambio de estado.</p>
                  </div>
                ) : (
                  <div className="mt-3 max-h-[220px] space-y-2 overflow-y-auto pr-1">
                    {pendingOperationalOrders.map((order) => {
                      const statusLabel = order.status === 'open'
                        ? 'Abierto'
                        : order.status === 'preparing'
                          ? 'Preparando'
                          : order.status === 'ready'
                            ? 'Listo'
                            : 'Por cobrar';

                      const badgeVariant = order.status === 'open'
                        ? 'warning'
                        : order.status === 'preparing'
                          ? 'info'
                          : order.status === 'ready'
                            ? 'success'
                            : 'accent';

                      return (
                        <button
                          key={order.id}
                          onClick={() => focusOrderInBilling(order)}
                          className="w-full rounded-[12px] border px-3 py-2.5 text-left transition-all hover:brightness-105"
                          style={{
                            background: activeOrder?.id === order.id ? 'var(--accent-subtle)' : 'var(--bg-card)',
                            borderColor: activeOrder?.id === order.id ? 'var(--accent)' : 'var(--border)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                                Pedido #{order.number} · Mesa {order.tableNumber ? String(order.tableNumber).padStart(2, '0') : '--'}
                              </p>
                              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>{order.waiter}</p>
                            </div>
                            <Badge variant={badgeVariant} size="sm">{statusLabel}</Badge>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {selectedTable && (
                <div className="mb-4 rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Mesa activa</p>
                  <p className="mt-2 text-[18px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{selectedTable.name ?? `Mesa ${selectedTable.number.toString().padStart(2, '0')}`}</p>
                  <p className="mt-1 text-[12px]" style={{ color: 'var(--text-secondary)' }}>{selectedTable.seats} puestos · {activeOrder ? `Pedido #${activeOrder.number}` : 'Sin pedido activo'}</p>
                </div>
              )}
              <OrderPanel
                accounts={visibleAccounts}
                activeAccountId={selectedAccountId}
                onSelectAccount={selectAccount}
                items={activeOrder?.items ?? []}
                guests={activeOrder?.guests ?? 1}
                onSetGuests={(guests) => { void setActiveOrderGuests(guests); }}
                onQtyChange={qtyChange}
                onRemove={removeItem}
                onCloseOrder={closeCurrentOrder}
                orderNum={activeOrder?.number ?? 0}
                waiter={activeOrder?.waiter ?? 'Sin asignar'}
                subtotal={activeOrder?.subtotal ?? 0}
                vat={activeOrder?.vat ?? 0}
                serving={activeOrder?.serving ?? 0}
                flatTotal={activeOrder?.flatTotal ?? 0}
                total={activeOrder?.total ?? 0}
                vatLabel={vatLabel}
                servingLabel={servingLabel}
                billingStatusLabel={billingStatusLabel}
                discountAmount={activeOrder?.discountAmount ?? 0}
                discountSummary={discountSummary}
                canCloseOrder={canCloseCurrentOrder}
                isClosingOrder={isSyncing}
                onCreateNewAccount={handleCreateNewAccount}
                isCreatingAccount={isCreatingAccount}
                onApplyDiscount={handleApplyDiscount}
                isApplyingDiscount={isApplyingDiscount}
                onSettlePayment={handleSettlePayment}
                isSettlingPayment={isSettlingPayment}
                canEditOrder={canEditOrder}
                canApplyDiscount={canApplyDiscount && !isServiceRole}
                canSplitAccount={canSplitAccount && !isServiceRole}
                canSettlePayment={canSettlePayment && !isServiceRole}
                operationalStatusLabel={operationalStatusLabel}
                isSettlementEnabled={Boolean(isSettlementEnabled)}
                layout="billing"
              />
            </div>
          ) : (
            <>
              <h3 className="text-[15px] font-bold mb-3 capitalize" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
                {search.trim() ? 'Resultados de búsqueda' : categories.find(c => c.id === activeCategory)?.label}
              </h3>
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2">
                  <span style={{ fontSize: 40 }}>🔍</span>
                  <p className="text-[14px]" style={{ color: 'var(--text-muted)' }}>No se encontraron productos</p>
                </div>
              ) : (
                <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
                  {filtered.map(item => (
                    <ProductCard key={item.id} item={item} onAdd={() => addToCart(item.id)} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Order panel */}
      <div className={`flex min-h-0 w-full flex-shrink-0 border-t xl:h-full xl:w-auto xl:border-l xl:border-t-0 ${showDesktopBillingModule ? 'xl:hidden' : ''}`} style={{ borderColor: 'var(--border)' }}>
        <OrderPanel
          accounts={visibleAccounts}
          activeAccountId={selectedAccountId}
          onSelectAccount={selectAccount}
          items={activeOrder?.items ?? []}
          guests={activeOrder?.guests ?? 1}
          onSetGuests={(guests) => { void setActiveOrderGuests(guests); }}
          onQtyChange={qtyChange}
          onRemove={removeItem}
          onCloseOrder={closeCurrentOrder}
          orderNum={activeOrder?.number ?? 0}
          waiter={activeOrder?.waiter ?? 'Sin asignar'}
          subtotal={activeOrder?.subtotal ?? 0}
          vat={activeOrder?.vat ?? 0}
          serving={activeOrder?.serving ?? 0}
          flatTotal={activeOrder?.flatTotal ?? 0}
          total={activeOrder?.total ?? 0}
          vatLabel={vatLabel}
          servingLabel={servingLabel}
          billingStatusLabel={billingStatusLabel}
          discountAmount={activeOrder?.discountAmount ?? 0}
          discountSummary={discountSummary}
          canCloseOrder={canCloseCurrentOrder}
          isClosingOrder={isSyncing}
          onCreateNewAccount={handleCreateNewAccount}
          isCreatingAccount={isCreatingAccount}
          onApplyDiscount={handleApplyDiscount}
          isApplyingDiscount={isApplyingDiscount}
          onSettlePayment={handleSettlePayment}
          isSettlingPayment={isSettlingPayment}
          canEditOrder={canEditOrder}
          canApplyDiscount={canApplyDiscount && !isServiceRole}
          canSplitAccount={canSplitAccount && !isServiceRole}
          canSettlePayment={canSettlePayment && !isServiceRole}
          operationalStatusLabel={operationalStatusLabel}
          isSettlementEnabled={Boolean(isSettlementEnabled)}
        />
      </div>

      <Modal
        open={!!pendingItem}
        onClose={() => setPendingItem(null)}
        title={pendingItem ? `Agregar ${pendingItem.name}` : ''}
        width={420}
      >
        <div className="p-5 space-y-4">
          <div>
            <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>Selecciona primero la mesa del pedido</p>
            <p className="text-[12px] mt-1" style={{ color: 'var(--text-muted)' }}>Caja debe validar la mesa antes de vender. Si está reservada, verás el contexto de la reserva.</p>
          </div>
          {availableTables.length === 0 ? (
            <div className="rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
              <p className="text-[12px] font-semibold" style={{ color: 'var(--warning)' }}>No hay mesas disponibles</p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--warning)' }}>Debes liberar una mesa o crear una nueva desde Mesas.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[320px] overflow-y-auto">
              {availableTables.map((table) => (
                <button
                  key={table.id}
                  onClick={() => assignItemToTable(table)}
                  className="w-full rounded-[12px] border px-3 py-3 text-left transition-all hover:brightness-105"
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{table.name ?? `Mesa ${table.number.toString().padStart(2, '0')}`}</p>
                      <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>{table.seats} puestos · {table.locationType}</p>
                      {table.status === 'reserved' && (
                        <p className="text-[10px] mt-1" style={{ color: 'var(--info)' }}>
                          Reservada para {table.reservedFor || 'cliente pendiente'}{table.reservedAt ? ` · ${table.reservedAt}` : ''}
                        </p>
                      )}
                    </div>
                    <Badge variant={table.status === 'reserved' ? 'info' : table.status === 'occupied' ? 'warning' : 'success'}>
                      {table.status === 'reserved' ? 'Reservada' : table.status === 'occupied' ? 'Ocupada' : 'Disponible'}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          )}
          <div className="flex justify-end">
            <Button variant="ghost" onClick={() => setPendingItem(null)} style={{ borderColor: 'var(--border)', border: '1px solid' }}>
              Cancelar
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
