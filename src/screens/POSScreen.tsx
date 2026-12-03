import { useEffect, useState, useMemo } from 'react';
import type { CashSession, Category, MenuItem, PaymentMethod, PaymentTender, PosOrder, Table } from '../types';
import { MENU_TABS } from '../data';
import { IconSearch, IconPlus, IconMinus, IconQR, IconBell, IconUsers, IconPercent, IconX, IconChevronRight, IconMic } from '../components/Icons';
import { Button, Badge, Avatar, Input, Modal, Select } from '../components/ui';
import { formatCurrency } from '../currency';
import { useAuth } from '../auth';
import { useMenu } from '../menu';
import { useOperationalSettings } from '../operational-settings';
import { useOperations } from '../operations';
import { closeCashSession, fetchCurrentCashSession, openCashSession, subscribeToOperationsEvents } from '../operations-api';
import { getTerminalId } from '../terminal-id';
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
        className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-[11px] border transition-all duration-150 hover:brightness-110 touch-manipulation"
        style={{ background: 'var(--accent-subtle)', borderColor: 'var(--accent-ring)', color: 'var(--accent)' }}
      >
        <IconPlus size={14} />
      </button>
    </div>
  );
}

function getOrderQueuePresentation(order: PosOrder) {
  if (order.status === 'open') {
    return { label: 'Abierto', variant: 'warning' as const };
  }
  if (order.status === 'preparing') {
    return { label: 'Preparando', variant: 'info' as const };
  }
  if (order.status === 'ready') {
    return { label: 'Listo', variant: 'success' as const };
  }
  if (order.status === 'picked_up') {
    return { label: 'Retirado por mesero', variant: 'info' as const };
  }
  return {
    label: order.billingStatus === 'partially_paid' ? 'Abonado · por cobrar' : 'Por cobrar',
    variant: 'accent' as const,
  };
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
  onSettlePayment: (tenders: PaymentTender[]) => Promise<boolean>;
  isSettlingPayment: boolean;
  onSendToKitchen: () => void;
  isSendingToKitchen: boolean;
  cashSession: CashSession | null;
  cashSessionReady: boolean;
  cashSessionError: string;
  cashSessionNotice: string;
  openingAmount: string;
  onOpeningAmountChange: (value: string) => void;
  onOpenCashSession: () => void;
  isOpeningCash: boolean;
  onRequestCloseCashSession: () => void;
  onRefreshCashSession: () => void;
  canEditOrder: boolean;
  canApplyDiscount: boolean;
  canSplitAccount: boolean;
  canSettlePayment: boolean;
  operationalStatusLabel: string;
  isSettlementEnabled: boolean;
  balanceDue: number;
  cashSessionOpen: boolean;
  kitchenSentAt?: string;
  hasItems: boolean;
  layout?: 'side' | 'billing';
}

interface PaymentDraft {
  id: string;
  method: PaymentMethod;
  amountApplied: string;
  amountReceived: string;
  confirmed: boolean;
}

function createPaymentKey() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'bank_transfer', label: 'Transferencia' },
  { value: 'card_terminal', label: 'Tarjeta · datáfono' },
];

function OrderPanel({ accounts, activeAccountId, onSelectAccount, items, guests, onSetGuests, onQtyChange, onRemove, onCloseOrder, orderNum, waiter, subtotal, vat, serving, flatTotal, total, vatLabel, servingLabel, billingStatusLabel, discountAmount, discountSummary, canCloseOrder, isClosingOrder, onCreateNewAccount, isCreatingAccount, onApplyDiscount, isApplyingDiscount, onSettlePayment, isSettlingPayment, onSendToKitchen, isSendingToKitchen, cashSession, cashSessionReady, cashSessionError, cashSessionNotice, openingAmount, onOpeningAmountChange, onOpenCashSession, isOpeningCash, onRequestCloseCashSession, onRefreshCashSession, canEditOrder, canApplyDiscount, canSplitAccount, canSettlePayment, operationalStatusLabel, isSettlementEnabled, balanceDue, cashSessionOpen, kitchenSentAt, hasItems, layout = 'side' }: OrderPanelProps) {
  const isBillingLayout = layout === 'billing';

  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountCode, setDiscountCode] = useState('');
  const [discountMode, setDiscountMode] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('0');
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentDrafts, setPaymentDrafts] = useState<PaymentDraft[]>([]);
  const [paymentFormError, setPaymentFormError] = useState('');
  const appliedAmount = paymentDrafts.reduce((sum, tender) => sum + (Number(tender.amountApplied) || 0), 0);

  const openPayment = () => {
    const defaultAmount = String(Math.max(0, Math.round(balanceDue)));
    setPaymentDrafts([{
      id: createPaymentKey(),
      method: 'cash',
      amountApplied: defaultAmount,
      amountReceived: defaultAmount,
      confirmed: false,
    }]);
    setPaymentFormError('');
    setPaymentOpen(true);
  };

  const updatePaymentDraft = (id: string, updates: Partial<PaymentDraft>) => {
    setPaymentDrafts((drafts) => drafts.map((draft) => {
      if (draft.id !== id) {
        return draft;
      }

      const next = { ...draft, ...updates, id: createPaymentKey() };
      if (updates.method && updates.method !== draft.method) {
        next.amountReceived = next.amountApplied;
        next.confirmed = false;
      } else if (updates.amountApplied !== undefined && draft.method !== 'cash') {
        next.amountReceived = updates.amountApplied;
      }
      return next;
    }));
  };

  const addPaymentMethod = () => {
    const usedMethods = new Set(paymentDrafts.map((draft) => draft.method));
    const nextMethod = PAYMENT_METHODS.find((method) => !usedMethods.has(method.value));
    if (!nextMethod || paymentDrafts.length >= PAYMENT_METHODS.length) {
      return;
    }

    const remaining = Math.max(0, Math.round(balanceDue - appliedAmount));
    const id = createPaymentKey();
    setPaymentDrafts((drafts) => [...drafts, {
      id,
      method: nextMethod.value,
      amountApplied: String(remaining),
      amountReceived: String(remaining),
      confirmed: false,
    }]);
  };

  const submitPayment = async () => {
    try {
      const tenders: PaymentTender[] = paymentDrafts.map((draft) => {
      const amountAppliedCop = Number(draft.amountApplied);
      if (!Number.isSafeInteger(amountAppliedCop) || amountAppliedCop <= 0) {
        throw new Error('Cada medio de pago debe tener un valor entero positivo en COP.');
      }
      if (draft.method === 'cash') {
        const amountReceivedCop = Number(draft.amountReceived);
        if (!Number.isSafeInteger(amountReceivedCop) || amountReceivedCop < amountAppliedCop) {
          throw new Error('El efectivo recibido debe ser un valor entero igual o mayor al aplicado.');
        }
        return { method: draft.method, amountAppliedCop, amountReceivedCop, idempotencyKey: draft.id };
      }
      if (!draft.confirmed) {
        throw new Error('Confirma que cada pago con transferencia o datáfono fue recibido.');
      }
      return { method: draft.method, amountAppliedCop, confirmed: true, idempotencyKey: draft.id };
      });

      if (tenders.reduce((sum, tender) => sum + tender.amountAppliedCop, 0) > balanceDue) {
        throw new Error('La suma de los medios de pago no puede superar el saldo pendiente.');
      }

      setPaymentFormError('');
      if (await onSettlePayment(tenders)) {
        setPaymentOpen(false);
        setPaymentDrafts([]);
      }
    } catch (error) {
      setPaymentFormError(error instanceof Error ? error.message : 'No se pudo validar el pago.');
    }
  };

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
                  background: activeAccountId === account.id ? 'var(--accent-subtle)' : 'transparent',
                  color: activeAccountId === account.id ? 'var(--accent)' : 'var(--text-secondary)',
                  borderColor: activeAccountId === account.id ? 'var(--accent-ring)' : 'var(--border)',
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
        {canSettlePayment && (
          <div className="rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Caja principal</p>
                <p className="mt-1 text-[12px] font-semibold" role="status" style={{ color: cashSessionError ? 'var(--error)' : cashSessionOpen ? 'var(--success)' : 'var(--text-secondary)' }}>
                  {!cashSessionReady ? 'Consultando sesión...' : cashSessionError ? 'Estado no disponible' : cashSessionOpen ? 'Abierta' : 'Cerrada'}
                </p>
              </div>
              {cashSessionOpen ? (
                <Button variant="secondary" onClick={onRequestCloseCashSession}>Cerrar caja</Button>
              ) : cashSessionError ? (
                <Button variant="secondary" onClick={onRefreshCashSession}>Actualizar</Button>
              ) : (
                <Button variant="primary" onClick={onOpenCashSession} loading={isOpeningCash} disabled={isOpeningCash || !cashSessionReady}>
                  Abrir caja
                </Button>
              )}
            </div>
            {cashSessionOpen && cashSession && (
              <p className="mt-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Efectivo esperado: {formatCurrency(cashSession.expectedAmountCop)}
              </p>
            )}
            {cashSessionError && (
              <p className="mt-2 text-[11px]" role="alert" style={{ color: 'var(--error)' }}>{cashSessionError}</p>
            )}
            {!cashSessionOpen && cashSessionReady && (
              <div className="mt-2 space-y-2">
                {!cashSessionError && (
                  <Input
                    label="Saldo inicial (COP)"
                    type="number"
                    min="0"
                    step="1"
                    value={openingAmount}
                    onChange={(event) => onOpeningAmountChange(event.target.value)}
                  />
                )}
              </div>
            )}
            {cashSessionNotice && <p className="mt-2 text-[11px]" role="status" style={{ color: 'var(--success)' }}>{cashSessionNotice}</p>}
          </div>
        )}
        {canEditOrder && operationalStatusLabel === 'Abierto' && hasItems && (
          <Button variant="secondary" fullWidth onClick={onSendToKitchen} loading={isSendingToKitchen}>
            {kitchenSentAt ? 'Reenviar comanda a cocina' : 'Enviar comanda a cocina'}
          </Button>
        )}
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
          <button className="min-h-[48px] rounded-[11px] border px-3 py-2 text-[13px] font-semibold transition-all hover:brightness-110"
            style={{ background: 'var(--accent-subtle)', borderColor: 'var(--accent-ring)', color: 'var(--accent)' }}>
            Cuenta actual
          </button>
        </div>
        <Button variant="primary" fullWidth onClick={openPayment} disabled={!isSettlementEnabled || !canSettlePayment || !cashSessionOpen}>
          Cobrar cuenta
        </Button>
        {isSettlementEnabled && canSettlePayment && !cashSessionOpen && (
          <p className="text-center text-[11px]" role="status" style={{ color: 'var(--warning)' }}>
            Abre la caja principal para habilitar el cobro.
          </p>
        )}
      </div>

      <Modal open={paymentOpen} onClose={() => setPaymentOpen(false)} title="Registrar pago" width={520}>
        <div className="space-y-4 p-5">
          <div className="rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Saldo pendiente</span>
              <strong className="text-[16px]" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{formatCurrency(balanceDue)}</strong>
            </div>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>Puedes combinar medios o registrar un abono. La mesa solo se libera cuando el saldo llegue a cero.</p>
          </div>

          <div className="space-y-3">
            {paymentDrafts.map((draft) => {
              const usedByOthers = new Set(paymentDrafts.filter((entry) => entry.id !== draft.id).map((entry) => entry.method));
              const options = PAYMENT_METHODS.filter((method) => !usedByOthers.has(method.value));
              const applied = Number(draft.amountApplied) || 0;
              const received = Number(draft.amountReceived) || 0;
              return (
                <div key={draft.id} className="space-y-3 rounded-[14px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
                  <Select
                    options={options}
                    value={draft.method}
                    onChange={(method) => {
                      const validMethod = PAYMENT_METHODS.find((option) => option.value === method)?.value;
                      if (validMethod) {
                        updatePaymentDraft(draft.id, { method: validMethod });
                      }
                    }}
                    label="Medio de pago"
                  />
                  <Input
                    label="Valor aplicado (COP)"
                    type="number"
                    min="1"
                    step="1"
                    value={draft.amountApplied}
                    onChange={(event) => updatePaymentDraft(draft.id, { amountApplied: event.target.value })}
                  />
                  {draft.method === 'cash' ? (
                    <div className="space-y-2">
                      <Input
                        label="Efectivo recibido (COP)"
                        type="number"
                        min="0"
                        step="1"
                        value={draft.amountReceived}
                        onChange={(event) => updatePaymentDraft(draft.id, { amountReceived: event.target.value })}
                      />
                      <p className="text-right text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Cambio: {formatCurrency(Math.max(0, received - applied))}
                      </p>
                    </div>
                  ) : (
                    <label className="flex items-start gap-2 text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      <input
                        type="checkbox"
                        checked={draft.confirmed}
                        onChange={(event) => updatePaymentDraft(draft.id, { confirmed: event.target.checked })}
                        className="mt-0.5 accent-[var(--accent)]"
                      />
                      Confirmo que el pago fue recibido en el datáfono o en la cuenta bancaria.
                    </label>
                  )}
                  {paymentDrafts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPaymentDrafts((drafts) => drafts.filter((entry) => entry.id !== draft.id))}
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--error)' }}
                    >
                      Quitar medio
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {paymentDrafts.length < PAYMENT_METHODS.length && (
            <Button variant="secondary" fullWidth onClick={addPaymentMethod}>
              Agregar otro medio
            </Button>
          )}

          <div className="rounded-[12px] border px-3 py-3" style={{ borderColor: appliedAmount > balanceDue ? 'var(--error)' : 'var(--border)', background: 'var(--bg-card)' }}>
            <div className="flex items-center justify-between text-[12px]">
              <span style={{ color: 'var(--text-secondary)' }}>Aplicado en este cobro</span>
              <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{formatCurrency(appliedAmount)}</strong>
            </div>
            <div className="mt-1 flex items-center justify-between text-[12px]">
              <span style={{ color: 'var(--text-secondary)' }}>Saldo después del cobro</span>
              <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{formatCurrency(Math.max(0, balanceDue - appliedAmount))}</strong>
            </div>
          </div>

          {paymentFormError && <p className="text-[11px]" role="alert" style={{ color: 'var(--error)' }}>{paymentFormError}</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => setPaymentOpen(false)}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={() => { void submitPayment(); }}
              loading={isSettlingPayment}
              disabled={isSettlingPayment || !cashSessionOpen || paymentDrafts.length === 0 || appliedAmount <= 0 || appliedAmount > balanceDue}
            >
              Registrar pago
            </Button>
          </div>
        </div>
      </Modal>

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
  const { can, actor, session } = useAuth();
  const { menuItems, categories, backendMessage, usingFallbackData } = useMenu();
  const { settings } = useOperationalSettings();
  const { tables, activeOrders, selectedTable, activeOrder, visibleAccounts, selectedAccountId, selectTable, selectAccount, isSyncing, backendMessage: operationsBackendMessage, addItemToActiveOrder, addItemToTableOrder, createNewAccountForActiveOrder, applyDiscountToActiveOrder, settleActiveOrderPayment, sendActiveOrderToKitchen, changeActiveOrderItemQuantity, removeItemFromActiveOrder, setActiveOrderGuests, closeTableOrder } = useOperations();
  const [activeTab, setActiveTab] = useState('Menú 01');
  const [activeCategory, setActiveCategory] = useState<Category>(categories[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [isListeningSearch, setIsListeningSearch] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const [pendingItem, setPendingItem] = useState<MenuItem | null>(null);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [isApplyingDiscount, setIsApplyingDiscount] = useState(false);
  const [isSettlingPayment, setIsSettlingPayment] = useState(false);
  const [isSendingToKitchen, setIsSendingToKitchen] = useState(false);
  const [desktopSection, setDesktopSection] = useState<'menu' | 'billing'>(() => actor === 'cajero' ? 'billing' : 'menu');
  const [tableFilter, setTableFilter] = useState('all');
  const [adminOrderSearch, setAdminOrderSearch] = useState('');
  const [cashSession, setCashSession] = useState<CashSession | null>(null);
  const [cashSessionReady, setCashSessionReady] = useState(false);
  const [cashSessionRefreshKey, setCashSessionRefreshKey] = useState(0);
  const [cashSessionError, setCashSessionError] = useState('');
  const [cashSessionNotice, setCashSessionNotice] = useState('');
  const [openingAmount, setOpeningAmount] = useState('0');
  const [countedAmount, setCountedAmount] = useState('');
  const [isOpeningCash, setIsOpeningCash] = useState(false);
  const [isClosingCash, setIsClosingCash] = useState(false);
  const [closeCashModalOpen, setCloseCashModalOpen] = useState(false);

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
  const terminalId = getTerminalId();

  useEffect(() => {
    setDesktopSection(actor === 'cajero' ? 'billing' : 'menu');
  }, [actor]);

  useEffect(() => {
    if (!canSettlePayment || !session) {
      setCashSession(null);
      setCashSessionReady(false);
      return undefined;
    }

    let cancelled = false;
    const refreshCashSession = async () => {
      try {
        const response = await fetchCurrentCashSession();
        if (!cancelled) {
          setCashSession(response.cashSession);
          setCashSessionError('');
          setCashSessionReady(true);
        }
      } catch (error) {
        if (!cancelled) {
          setCashSession(null);
          setCashSessionError(error instanceof Error ? error.message : 'No se pudo consultar la caja principal.');
          setCashSessionReady(true);
        }
      }
    };

    void refreshCashSession();
    const source = subscribeToOperationsEvents((event) => {
      if (event.scopes?.includes('billing')) {
        void refreshCashSession();
      }
    }, { client: 'pos-main', actor, terminalId });
    source.onerror = () => source.close();

    return () => {
      cancelled = true;
      source.close();
    };
  }, [actor, canSettlePayment, session?.id, terminalId, cashSessionRefreshKey]);

  useEffect(() => {
    if (cashSession?.status === 'open') {
      setCountedAmount(String(cashSession.expectedAmountCop));
    }
  }, [cashSession?.id]);

  const handleOpenCashSession = async () => {
    const amount = Number(openingAmount);
    if (!openingAmount.trim() || !Number.isSafeInteger(amount) || amount < 0) {
      setCashSessionError('El saldo de apertura debe ser un valor entero no negativo en COP.');
      return;
    }

    setIsOpeningCash(true);
    setCashSessionError('');
    setCashSessionNotice('');
    try {
      const response = await openCashSession(amount);
      setCashSession(response.cashSession);
    } catch (error) {
      setCashSessionError(error instanceof Error ? error.message : 'No se pudo abrir la caja principal.');
    } finally {
      setIsOpeningCash(false);
    }
  };

  const handleCloseCashSession = async () => {
    if (!cashSession) {
      return;
    }
    const amount = Number(countedAmount);
    if (!countedAmount.trim() || !Number.isSafeInteger(amount) || amount < 0) {
      setCashSessionError('El efectivo contado debe ser un valor entero no negativo en COP.');
      return;
    }

    setIsClosingCash(true);
    setCashSessionError('');
    try {
      const response = await closeCashSession(cashSession.id, amount);
      const closedSession = response.cashSession;
      setCashSession(null);
      setCloseCashModalOpen(false);
      setCashSessionNotice(closedSession
        ? `Caja cerrada. Diferencia del arqueo: ${formatCurrency(closedSession.differenceAmountCop ?? 0)}.`
        : response.message ?? 'Caja cerrada correctamente.');
    } catch (error) {
      setCashSessionError(error instanceof Error ? error.message : 'No se pudo cerrar la caja principal.');
    } finally {
      setIsClosingCash(false);
    }
  };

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

  const handleSettlePayment = async (tenders: PaymentTender[]) => {
    if (!activeOrder || activeOrder.status !== 'served') {
      return false;
    }

    setIsSettlingPayment(true);
    try {
      const orderSnapshot = activeOrder;
      const result = await settleActiveOrderPayment(tenders);
      if (result.ok && result.order?.billingStatus === 'paid') {
        printReceipt(result.order ?? orderSnapshot, settings, selectedTable);
      }
      return result.ok;
    } finally {
      setIsSettlingPayment(false);
    }
  };

  const handleSendOrderToKitchen = async (orderId: string) => {
    setIsSendingToKitchen(true);
    try {
      await sendActiveOrderToKitchen(orderId);
    } finally {
      setIsSendingToKitchen(false);
    }
  };

  const operationalStatusLabel = activeOrder?.status === 'served'
    ? 'Entregado en mesa'
    : activeOrder?.status === 'picked_up'
      ? 'Retirado de cocina'
    : activeOrder?.status === 'ready'
      ? 'Listo para entregar'
      : activeOrder?.status === 'preparing'
        ? 'En preparación'
        : 'Abierto';

  const billingStatusLabel = activeOrder?.billingStatus === 'paid'
    ? 'Pagado'
    : activeOrder?.billingStatus === 'partially_paid'
      ? `Abonado · saldo ${formatCurrency(activeOrder.balanceDue)}`
    : activeOrder?.billingStatus === 'payable'
      ? 'Por cobrar'
      : 'En consumo';
  const isSettlementEnabled = activeOrder?.status === 'served' && ['payable', 'partially_paid'].includes(activeOrder.billingStatus);
  const ordersOpen = useMemo(() => activeOrders.filter((order) => order.status === 'open'), [activeOrders]);
  const ordersPreparing = useMemo(() => activeOrders.filter((order) => order.status === 'preparing'), [activeOrders]);
  const ordersReady = useMemo(() => activeOrders.filter((order) => order.status === 'ready'), [activeOrders]);
  const ordersPickedUp = useMemo(() => activeOrders.filter((order) => order.status === 'picked_up'), [activeOrders]);
  const ordersPayable = useMemo(() => activeOrders.filter((order) => order.status === 'served' && ['payable', 'partially_paid'].includes(order.billingStatus)), [activeOrders]);
  const operationalOrders = useMemo(() => (
    activeOrders
      .filter((order) => ['open', 'preparing', 'ready', 'picked_up'].includes(order.status)
        || (order.status === 'served' && ['payable', 'partially_paid'].includes(order.billingStatus)))
      .sort((a, b) => new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime())
  ), [activeOrders]);
  const pendingOperationalOrders = useMemo(() => (
    operationalOrders.filter((order) => tableFilter === 'all' || order.tableId === tableFilter)
  ), [operationalOrders, tableFilter]);
  const adminOrderSummaryOrders = useMemo(() => {
    const query = adminOrderSearch.trim().toLocaleLowerCase();
    if (!query) {
      return operationalOrders;
    }

    return operationalOrders.filter((order) => {
      const table = tables.find((candidate) => candidate.id === order.tableId);
      const { label: statusLabel } = getOrderQueuePresentation(order);
      const searchableText = [
        String(order.number),
        order.accountLabel,
        order.waiter,
        table?.name,
        order.tableNumber ? `mesa ${String(order.tableNumber).padStart(2, '0')}` : 'servicio general',
        statusLabel,
      ].filter(Boolean).join(' ').toLocaleLowerCase();

      return searchableText.includes(query);
    });
  }, [adminOrderSearch, operationalOrders, tables]);

  const focusOrderInBilling = (order: PosOrder) => {
    if (!order.tableId) {
      return;
    }

    setDesktopSection('billing');
    selectTable(order.tableId);
    selectAccount(order.id);
  };

  const focusOrderSummary = (order: PosOrder) => {
    if (!order.tableId) {
      return;
    }

    selectTable(order.tableId);
    selectAccount(order.id);
  };

  const showDesktopBillingModule = desktopSection === 'billing';
  const cashSessionOpen = cashSessionReady && cashSession?.status === 'open';
  const refreshCashSession = () => {
    setCashSessionReady(false);
    setCashSessionRefreshKey((key) => key + 1);
  };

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
            <>
              <div className="space-y-3 xl:hidden">
                <div>
                  <h3 className="text-[15px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Pedidos en seguimiento</h3>
                  <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>Selecciona un pedido para revisar su cuenta y estado.</p>
                </div>
                <label className="flex max-w-xs flex-col gap-1 text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Filtrar por mesa
                  <select
                    value={tableFilter}
                    onChange={(event) => setTableFilter(event.target.value)}
                    className="min-h-[40px] rounded-[10px] border px-3 text-[12px] outline-none"
                    style={{ color: 'var(--text-primary)', background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                  >
                    <option value="all">Todas las mesas</option>
                    {tables.map((table) => (
                      <option key={table.id} value={table.id}>{table.name ?? `Mesa ${String(table.number).padStart(2, '0')}`}</option>
                    ))}
                  </select>
                </label>
                {pendingOperationalOrders.length === 0 ? (
                  <div className="rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                    <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay pedidos pendientes por cambio de estado.</p>
                  </div>
                ) : (
                  <div className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
                    {pendingOperationalOrders.map((order) => {
                      const { label: statusLabel, variant } = getOrderQueuePresentation(order);
                      const table = tables.find((candidate) => candidate.id === order.tableId);
                      const tableLabel = order.tableNumber
                        ? `Mesa ${String(order.tableNumber).padStart(2, '0')}`
                        : table?.name ?? 'Servicio general';

                      return (
                        <button
                          key={order.id}
                          onClick={() => focusOrderInBilling(order)}
                          className="w-full rounded-[12px] border px-3 py-2.5 text-left transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                          disabled={!order.tableId}
                          title={!order.tableId ? 'Este pedido no está asociado a una mesa' : undefined}
                          style={{
                            background: activeOrder?.id === order.id ? 'var(--accent-subtle)' : 'var(--bg-card)',
                            borderColor: activeOrder?.id === order.id ? 'var(--accent)' : 'var(--border)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                                Pedido #{order.number} · {tableLabel}
                              </p>
                              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>{order.waiter}</p>
                            </div>
                            <Badge variant={variant} size="sm">{statusLabel}</Badge>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="hidden xl:block">
              <div className="mb-4 rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Control de estados en caja</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant={ordersOpen.length > 0 ? 'warning' : 'muted'}>Abiertos {ordersOpen.length}</Badge>
                  <Badge variant={ordersPreparing.length > 0 ? 'info' : 'muted'}>Preparando {ordersPreparing.length}</Badge>
                  <Badge variant={ordersReady.length > 0 ? 'success' : 'muted'}>Listos {ordersReady.length}</Badge>
                  <Badge variant={ordersPickedUp.length > 0 ? 'info' : 'muted'}>Retirados {ordersPickedUp.length}</Badge>
                  <Badge variant={ordersPayable.length > 0 ? 'accent' : 'muted'}>Por cobrar {ordersPayable.length}</Badge>
                </div>
                <p className="mt-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>Selecciona un pedido pendiente para abrirlo directamente en facturación.</p>
                <label className="mt-3 flex max-w-xs flex-col gap-1 text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Filtrar por mesa
                  <select
                    value={tableFilter}
                    onChange={(event) => setTableFilter(event.target.value)}
                    className="min-h-[40px] rounded-[10px] border px-3 text-[12px] outline-none"
                    style={{ color: 'var(--text-primary)', background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                  >
                    <option value="all">Todas las mesas</option>
                    {tables.map((table) => (
                      <option key={table.id} value={table.id}>{table.name ?? `Mesa ${String(table.number).padStart(2, '0')}`}</option>
                    ))}
                  </select>
                </label>
                {pendingOperationalOrders.length === 0 ? (
                  <div className="mt-3 rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                    <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay pedidos pendientes por cambio de estado.</p>
                  </div>
                ) : (
                  <div className="mt-3 max-h-[220px] space-y-2 overflow-y-auto pr-1">
                    {pendingOperationalOrders.map((order) => {
                      const { label: statusLabel, variant } = getOrderQueuePresentation(order);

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
                            <Badge variant={variant} size="sm">{statusLabel}</Badge>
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
                onSendToKitchen={() => { if (activeOrder) void handleSendOrderToKitchen(activeOrder.id); }}
                isSendingToKitchen={isSendingToKitchen}
                cashSession={cashSession}
                cashSessionReady={cashSessionReady}
                cashSessionError={cashSessionError}
                cashSessionNotice={cashSessionNotice}
                openingAmount={openingAmount}
                onOpeningAmountChange={setOpeningAmount}
                onOpenCashSession={() => { void handleOpenCashSession(); }}
                isOpeningCash={isOpeningCash}
                onRequestCloseCashSession={() => setCloseCashModalOpen(true)}
                onRefreshCashSession={refreshCashSession}
                canEditOrder={canEditOrder}
                canApplyDiscount={canApplyDiscount && !isServiceRole}
                canSplitAccount={canSplitAccount && !isServiceRole}
                canSettlePayment={canSettlePayment && !isServiceRole}
                operationalStatusLabel={operationalStatusLabel}
                isSettlementEnabled={Boolean(isSettlementEnabled)}
                balanceDue={activeOrder?.balanceDue ?? activeOrder?.total ?? 0}
                cashSessionOpen={Boolean(cashSessionOpen)}
                kitchenSentAt={activeOrder?.kitchenSentAt}
                hasItems={Boolean(activeOrder?.items.length)}
                layout="billing"
              />
              </div>
            </>
          ) : (
            <>
              {actor === 'administrador' && (
                <section aria-labelledby="admin-order-summary-title" className="mb-5 rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 id="admin-order-summary-title" className="text-[13px] font-bold" style={{ color: 'var(--text-primary)' }}>Seguimiento de pedidos</h3>
                      <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {operationalOrders.length} {operationalOrders.length === 1 ? 'pedido activo' : 'pedidos activos'} · selecciona uno para ver su cuenta
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant={ordersOpen.length > 0 ? 'warning' : 'muted'} size="sm">Abiertos {ordersOpen.length}</Badge>
                      <Badge variant={ordersPreparing.length > 0 ? 'info' : 'muted'} size="sm">Preparando {ordersPreparing.length}</Badge>
                      <Badge variant={ordersReady.length > 0 ? 'success' : 'muted'} size="sm">Listos {ordersReady.length}</Badge>
                      <Badge variant={ordersPickedUp.length > 0 ? 'info' : 'muted'} size="sm">Retirados {ordersPickedUp.length}</Badge>
                      <Badge variant={ordersPayable.length > 0 ? 'accent' : 'muted'} size="sm">Por cobrar {ordersPayable.length}</Badge>
                    </div>
                  </div>
                  <label htmlFor="admin-order-summary-search" className="sr-only">Buscar pedido por número, mesa, mesero o estado</label>
                  <div className="mt-3 flex min-h-[40px] items-center gap-2 rounded-[12px] border px-3" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                    <IconSearch size={14} style={{ color: 'var(--text-muted)' }} />
                    <input
                      id="admin-order-summary-search"
                      type="search"
                      className="min-w-0 flex-1 bg-transparent text-[12px] outline-none"
                      placeholder="Buscar por pedido, mesa, mesero o estado"
                      value={adminOrderSearch}
                      onChange={(event) => setAdminOrderSearch(event.target.value)}
                      style={{ color: 'var(--text-primary)' }}
                    />
                    {adminOrderSearch && (
                      <button type="button" onClick={() => setAdminOrderSearch('')} className="flex h-8 w-8 items-center justify-center rounded-[10px]" style={{ color: 'var(--text-muted)' }} title="Limpiar búsqueda">
                        <IconX size={14} />
                      </button>
                    )}
                  </div>
                  {adminOrderSummaryOrders.length === 0 ? (
                    <p className="mt-3 rounded-[12px] border px-3 py-3 text-[12px]" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)', color: 'var(--text-secondary)' }}>
                      {operationalOrders.length === 0 ? 'No hay pedidos activos en este momento.' : 'No hay pedidos que coincidan con la búsqueda.'}
                    </p>
                  ) : (
                    <div className="mt-3 max-h-[220px] space-y-2 overflow-y-auto pr-1" aria-live="polite">
                      {adminOrderSummaryOrders.map((order) => {
                        const { label: statusLabel, variant } = getOrderQueuePresentation(order);
                        const table = tables.find((candidate) => candidate.id === order.tableId);
                        const tableLabel = order.tableNumber
                          ? `Mesa ${String(order.tableNumber).padStart(2, '0')}`
                          : table?.name ?? 'Servicio general';

                        return (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => focusOrderSummary(order)}
                            disabled={!order.tableId}
                            title={!order.tableId ? 'Este pedido no está asociado a una mesa' : undefined}
                            aria-label={`Pedido ${order.number}, ${tableLabel}, ${statusLabel}${order.waiter ? `, mesero ${order.waiter}` : ''}`}
                            className="w-full rounded-[12px] border px-3 py-2.5 text-left transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                            style={{
                              background: activeOrder?.id === order.id ? 'var(--accent-subtle)' : 'var(--bg-card)',
                              borderColor: activeOrder?.id === order.id ? 'var(--accent)' : 'var(--border)',
                            }}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                                  Pedido #{order.number} · {tableLabel}
                                </p>
                                <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>{order.waiter}</p>
                              </div>
                              <Badge variant={variant} size="sm">{statusLabel}</Badge>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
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
          onSendToKitchen={() => { if (activeOrder) void handleSendOrderToKitchen(activeOrder.id); }}
          isSendingToKitchen={isSendingToKitchen}
          cashSession={cashSession}
          cashSessionReady={cashSessionReady}
          cashSessionError={cashSessionError}
          cashSessionNotice={cashSessionNotice}
          openingAmount={openingAmount}
          onOpeningAmountChange={setOpeningAmount}
          onOpenCashSession={() => { void handleOpenCashSession(); }}
          isOpeningCash={isOpeningCash}
          onRequestCloseCashSession={() => setCloseCashModalOpen(true)}
          onRefreshCashSession={refreshCashSession}
          canEditOrder={canEditOrder}
          canApplyDiscount={canApplyDiscount && !isServiceRole}
          canSplitAccount={canSplitAccount && !isServiceRole}
          canSettlePayment={canSettlePayment && !isServiceRole}
          operationalStatusLabel={operationalStatusLabel}
          isSettlementEnabled={Boolean(isSettlementEnabled)}
          balanceDue={activeOrder?.balanceDue ?? activeOrder?.total ?? 0}
          cashSessionOpen={Boolean(cashSessionOpen)}
          kitchenSentAt={activeOrder?.kitchenSentAt}
          hasItems={Boolean(activeOrder?.items.length)}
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

      <Modal open={closeCashModalOpen} onClose={() => setCloseCashModalOpen(false)} title="Cerrar caja principal" width={440}>
        <div className="space-y-4 p-5">
          <div className="rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
            <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Efectivo esperado</p>
            <p className="mt-1 text-[18px] font-bold" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
              {formatCurrency(cashSession?.expectedAmountCop ?? 0)}
            </p>
          </div>
          <Input
            label="Efectivo contado (COP)"
            type="number"
            min="0"
            step="1"
            value={countedAmount}
            onChange={(event) => setCountedAmount(event.target.value)}
          />
          {cashSessionError && <p className="text-[11px]" role="alert" style={{ color: 'var(--error)' }}>{cashSessionError}</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => setCloseCashModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" loading={isClosingCash} disabled={isClosingCash || !cashSession} onClick={() => { void handleCloseCashSession(); }}>
              Confirmar cierre
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
