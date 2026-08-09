import { useEffect, useState, useMemo } from 'react';
import type { Category, MenuItem, PosOrder, Table } from '../types';
import { MENU_TABS } from '../data';
import { IconSearch, IconPlus, IconMinus, IconQR, IconBell, IconUsers, IconPercent, IconX, IconChevronRight } from '../components/Icons';
import { Button, Badge, Avatar, Input, Modal } from '../components/ui';
import { formatCurrency } from '../currency';
import { useAuth } from '../auth';
import { useMenu } from '../menu';
import { useOperationalSettings } from '../operational-settings';
import { useOperations } from '../operations';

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
        className="absolute bottom-3 right-3 w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-150 hover:brightness-110 active:scale-95"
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
  canCloseOrder: boolean;
}

function OrderPanel({ accounts, activeAccountId, onSelectAccount, items, guests, onSetGuests, onQtyChange, onRemove, onCloseOrder, orderNum, waiter, subtotal, vat, serving, flatTotal, total, vatLabel, servingLabel, billingStatusLabel, discountAmount, discountSummary, canCloseOrder, isClosingOrder, onCreateNewAccount, isCreatingAccount, onApplyDiscount, isApplyingDiscount, onSettlePayment, isSettlingPayment, canEditOrder, canApplyDiscount, canSplitAccount, canSettlePayment }: OrderPanelProps) {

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
      className="flex min-h-0 flex-col flex-shrink-0 overflow-hidden"
      style={{ width: 'var(--order-panel-w)', borderLeft: '1px solid var(--border)', background: 'var(--bg-surface)' }}
    >
      {/* Header */}
      <div className="px-5 pt-4 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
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

        {/* Actions */}
        <div className="px-4 pt-1 pb-5 space-y-2">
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
          <Button variant="primary" fullWidth onClick={onSettlePayment} loading={isSettlingPayment} disabled={billingStatusLabel !== 'Por cobrar' || !canSettlePayment}>
            Cobrar cuenta
          </Button>
          <Button variant="danger" fullWidth onClick={onCloseOrder} disabled={!canCloseOrder} loading={isClosingOrder}>
            Cerrar pedido
          </Button>
        </div>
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
  const { can } = useAuth();
  const { menuItems, categories, backendMessage, usingFallbackData } = useMenu();
  const { settings } = useOperationalSettings();
  const { tables, selectedTable, activeOrder, visibleAccounts, selectedAccountId, selectAccount, isSyncing, backendMessage: operationsBackendMessage, addItemToActiveOrder, addItemToTableOrder, createNewAccountForActiveOrder, applyDiscountToActiveOrder, settleActiveOrderPayment, changeActiveOrderItemQuantity, removeItemFromActiveOrder, setActiveOrderGuests, closeTableOrder } = useOperations();
  const [activeTab, setActiveTab] = useState('Menú 01');
  const [activeCategory, setActiveCategory] = useState<Category>(categories[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [pendingItem, setPendingItem] = useState<MenuItem | null>(null);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [isApplyingDiscount, setIsApplyingDiscount] = useState(false);
  const [isSettlingPayment, setIsSettlingPayment] = useState(false);

  useEffect(() => {
    if (!categories.some((category) => category.id === activeCategory)) {
      setActiveCategory(categories[0]?.id ?? '');
    }
  }, [activeCategory, categories]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return menuItems.filter(item =>
      item.category === activeCategory &&
      (item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q))
    );
  }, [activeCategory, menuItems, search]);

  const availableTables = useMemo(() => tables.filter((table) => table.status === 'available'), [tables]);
  const canCreateOrder = can('order.create');
  const canEditOrder = can('order.edit');
  const canApplyDiscount = can('order.discount');
  const canSplitAccount = can('order.split-account');
  const canSettlePayment = can('order.pay');
  const canCloseCurrentOrder = can('order.close') && Boolean(activeOrder && selectedTable);

  const addToCart = (id: string) => {
    if (!canCreateOrder && !canEditOrder) {
      return;
    }

    if (selectedTable) {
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
    setIsSettlingPayment(true);
    try {
      await settleActiveOrderPayment();
    } finally {
      setIsSettlingPayment(false);
    }
  };

  const billingStatusLabel = activeOrder?.billingStatus === 'paid'
    ? 'Pagado'
    : activeOrder?.billingStatus === 'payable'
      ? 'Por cobrar'
      : 'En consumo';

  const vatLabel = `IVA, ${Math.round((activeOrder?.vatRate ?? settings.vatRate) * 100)}%`;
  const servingLabel = `Servicio, ${Math.round((activeOrder?.servingFeeRate ?? settings.servingFeeRate) * 100)}%`;
  const discountSummary = activeOrder?.discountAmount ? `Descuento${activeOrder.discountCode ? ` · ${activeOrder.discountCode}` : ''}` : 'Descuento';

  return (
    <div className="flex flex-1 overflow-hidden" style={{ background: 'var(--bg-base)' }}>
      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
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
        <div className="flex-shrink-0 px-5 pt-4 pb-3 flex items-center justify-between gap-4 flex-wrap border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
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
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-2" style={{ color: 'var(--text-muted)' }}>Categorías</p>
            <div className="flex gap-2 overflow-x-auto">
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
          <div className="flex-shrink-0">
            <Input
              icon={<IconSearch size={14} />}
              placeholder="Buscar producto"
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ width: 200, fontSize: 13 }}
            />
          </div>
        </div>

        {/* Product grid */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <h3 className="text-[15px] font-bold mb-3 capitalize" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
            {categories.find(c => c.id === activeCategory)?.label}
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
        </div>
      </div>

      {/* Order panel */}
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
        canApplyDiscount={canApplyDiscount}
        canSplitAccount={canSplitAccount}
        canSettlePayment={canSettlePayment}
      />

      <Modal
        open={!!pendingItem}
        onClose={() => setPendingItem(null)}
        title={pendingItem ? `Agregar ${pendingItem.name}` : ''}
        width={420}
      >
        <div className="p-5 space-y-4">
          <div>
            <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>Selecciona una mesa disponible</p>
            <p className="text-[12px] mt-1" style={{ color: 'var(--text-muted)' }}>Se abrirá el pedido de la mesa y el plato quedará agregado de inmediato.</p>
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
                    </div>
                    <Badge variant="success">Disponible</Badge>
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
