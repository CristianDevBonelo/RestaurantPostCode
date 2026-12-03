export type Screen =
  | 'pos'
  | 'tables'
  | 'kitchen'
  | 'reports'
  | 'design-system'
  | 'mobile'
  | 'settings';

export type OperationalActor = 'administrador' | 'mesero' | 'cocina' | 'cajero' | 'contador';

export type MobileTab = 'menu' | 'tables' | 'orders' | 'profile';

export type QrEntryMode = 'menu' | 'waiter' | 'account';

export type PermissionKey =
  | 'screen.pos'
  | 'screen.tables'
  | 'screen.kitchen'
  | 'screen.reports'
  | 'screen.settings'
  | 'screen.design-system'
  | 'screen.mobile'
  | 'order.create'
  | 'order.edit'
  | 'order.discount'
  | 'order.pay'
  | 'order.close'
  | 'order.split-account'
  | 'table.open'
  | 'table.update'
  | 'table.status'
  | 'table.create'
  | 'table.delete'
  | 'table.reorder'
  | 'kitchen.advance'
  | 'reports.view'
  | 'settings.manage'
  | 'catalog.manage'
  | 'staff.manage';

export interface LocalUser {
  id: string;
  name: string;
  email: string;
  roleId: string;
  roleName: string;
  actor: OperationalActor;
  status: 'active' | 'blocked';
  pinConfigured: boolean;
  shiftLabel?: string;
  avatarUrl?: string;
}

export interface LocalRole {
  id: string;
  name: string;
  actor: OperationalActor;
  permissions: PermissionKey[];
  isSystem: boolean;
}

export interface LocalSession {
  id: string;
  terminalId: string;
  userId: string;
  startedAt: string;
  lastSeenAt: string;
  user: LocalUser;
}

export type Category = string;

export interface MenuCategory {
  id: string;
  label: string;
  emoji: string;
  sortOrder: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  category: Category;
  image: string;
  tags?: string[];
  popular?: boolean;
  sortOrder: number;
}

export interface OperationalSettings {
  restaurantName: string;
  currencyCode: string;
  vatRate: number;
  servingFeeRate: number;
  flatFeePerGuest: number;
  autoCloseAccounts: boolean;
  printReceipts: boolean;
}

export type ThemeMode = 'light' | 'dark';

export type ThemeVars = Record<string, string>;

export interface DesignThemeConfig {
  mode: ThemeMode;
  light: ThemeVars;
  dark: ThemeVars;
}

export interface OperationsEventMessage {
  type: string;
  timestamp: string;
  actor?: OperationalActor | 'all';
  client?: 'pos-main' | 'waiter-apk' | 'kitchen-desktop' | 'public-qr' | 'all';
  scopes?: string[];
  terminalId?: string;
  tableId?: string;
  orderId?: string;
  fromStatus?: PosOrderStatus;
  toStatus?: PosOrderStatus;
}

export type PaymentMethod = 'cash' | 'card_terminal' | 'bank_transfer';

export interface PaymentTender {
  method: PaymentMethod;
  amountAppliedCop: number;
  amountReceivedCop?: number;
  externalReference?: string;
  idempotencyKey: string;
  confirmed?: boolean;
}

export interface CashSession {
  id: string;
  registerId: string;
  status: 'open' | 'closed';
  openingAmountCop: number;
  expectedAmountCop: number;
  countedAmountCop?: number;
  differenceAmountCop?: number;
  openedBy: string;
  openedAt: string;
  closedBy?: string;
  closedAt?: string;
}

export interface TableQrSettings {
  tableId: string;
  enabled: boolean;
  defaultMode: QrEntryMode;
  allowCallWaiter: boolean;
  allowViewAccount: boolean;
  allowSelfOrder: boolean;
  welcomeTitle: string;
  welcomeMessage: string;
  updatedAt: string;
}

export interface TableQrConfiguration {
  table: Table;
  settings: TableQrSettings;
  publicUrl: string;
}

export interface ServiceAlert {
  id: string;
  tableId?: string;
  tableNumber?: number;
  tableName?: string;
  orderId?: string;
  type: 'waiter' | 'account' | 'customer-order';
  source: 'qr' | 'pos' | 'kitchen';
  status: 'open' | 'resolved';
  message: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicQrTablePayload {
  restaurantName: string;
  table: Table;
  settings: TableQrSettings;
  menu: MenuItem[];
  accounts: PosOrder[];
  activeOrder: PosOrder | null;
}

export interface CartItem {
  item: MenuItem;
  quantity: number;
}

export type PosOrderStatus = 'open' | 'preparing' | 'ready' | 'picked_up' | 'served' | 'closed';

export interface PosOrderItem {
  id: string;
  menuItemId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  notes?: string;
  subtotal: number;
}

export interface PosOrder {
  id: string;
  number: number;
  tableId?: string;
  tableNumber?: number;
  accountLabel: string;
  accountIndex: number;
  waiter: string;
  guests: number;
  notes?: string;
  status: PosOrderStatus;
  billingStatus: 'in_progress' | 'payable' | 'partially_paid' | 'paid';
  discountCode?: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  discountAmount: number;
  flatFee: number;
  vatRate: number;
  servingFeeRate: number;
  subtotal: number;
  vat: number;
  serving: number;
  flatTotal: number;
  total: number;
  paidAmount: number;
  balanceDue: number;
  paidAt?: string;
  kitchenSentAt?: string;
  items: PosOrderItem[];
  openedAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  number: number;
  tableId?: string;
  tableNumber?: number;
  waiter: string;
  items: CartItem[];
  status: 'pending' | 'preparing' | 'ready' | 'served';
  guests: number;
  notes?: string;
  createdAt: Date;
  tab: 'current' | 'new';
  flatFee: number;
  vatRate: number;
  servingFeeRate: number;
}

export type TableStatus = 'available' | 'occupied' | 'reserved' | 'cleaning';

export type TableLocationType = 'mesa' | 'barra' | 'terraza' | 'salon';

export interface Table {
  id: string;
  number: number;
  name?: string;
  locationType: TableLocationType;
  sortOrder: number;
  seats: number;
  status: TableStatus;
  waiter?: string;
  orderId?: string;
  currentOrderNumber?: number;
  currentOrderTotal?: number;
  currentOrderOpenedAt?: string;
  activeAccountCount?: number;
  reservedFor?: string;
  reservedAt?: string;
}
