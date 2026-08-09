import cors from 'cors';
import Database from 'better-sqlite3';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedOrders, seedTables } from './operations-seed.js';
import { seedCategories, seedMenuItems } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDirectory = path.resolve(__dirname, '../local-data');
const databasePath = path.join(dataDirectory, 'resto-pos.sqlite');
const port = Number.parseInt(process.env.API_PORT || '3456', 10);

fs.mkdirSync(dataDirectory, { recursive: true });

const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    emoji TEXT NOT NULL,
    sort_order INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS menu_items (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    category_id TEXT NOT NULL,
    price REAL NOT NULL,
    original_price REAL,
    image TEXT NOT NULL,
    tags_json TEXT NOT NULL DEFAULT '[]',
    popular INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS dining_tables (
    id TEXT PRIMARY KEY,
    number INTEGER NOT NULL UNIQUE,
    name TEXT,
    location_type TEXT NOT NULL DEFAULT 'mesa',
    sort_order INTEGER NOT NULL DEFAULT 0,
    seats INTEGER NOT NULL,
    status TEXT NOT NULL,
    waiter TEXT,
    active_order_id TEXT,
    reserved_for TEXT,
    reserved_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pos_orders (
    id TEXT PRIMARY KEY,
    number INTEGER NOT NULL UNIQUE,
    table_id TEXT,
    account_index INTEGER NOT NULL DEFAULT 1,
    account_label TEXT NOT NULL DEFAULT 'Cuenta 1',
    waiter TEXT NOT NULL,
    guests INTEGER NOT NULL DEFAULT 1,
    notes TEXT,
    status TEXT NOT NULL,
    billing_status TEXT NOT NULL DEFAULT 'in_progress',
    discount_code TEXT,
    discount_type TEXT NOT NULL DEFAULT 'percent',
    discount_value REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    flat_fee REAL NOT NULL DEFAULT 0,
    vat_rate REAL NOT NULL DEFAULT 0,
    serving_fee_rate REAL NOT NULL DEFAULT 0,
    subtotal_amount REAL NOT NULL DEFAULT 0,
    vat_amount REAL NOT NULL DEFAULT 0,
    serving_amount REAL NOT NULL DEFAULT 0,
    flat_total_amount REAL NOT NULL DEFAULT 0,
    total_amount REAL NOT NULL DEFAULT 0,
    opened_at TEXT NOT NULL,
    paid_at TEXT,
    closed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (table_id) REFERENCES dining_tables(id) ON UPDATE CASCADE ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS operational_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    restaurant_name TEXT NOT NULL DEFAULT 'Ristorante UI',
    currency_code TEXT NOT NULL DEFAULT 'COP',
    vat_rate REAL NOT NULL DEFAULT 0,
    serving_fee_rate REAL NOT NULL DEFAULT 0.10,
    flat_fee_per_guest REAL NOT NULL DEFAULT 5000,
    auto_close_accounts INTEGER NOT NULL DEFAULT 0,
    print_receipts INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS design_theme_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    active_mode TEXT NOT NULL DEFAULT 'light',
    light_vars_json TEXT NOT NULL,
    dark_vars_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS qr_table_settings (
    table_id TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL DEFAULT 1,
    default_mode TEXT NOT NULL DEFAULT 'menu',
    allow_call_waiter INTEGER NOT NULL DEFAULT 1,
    allow_view_account INTEGER NOT NULL DEFAULT 1,
    allow_self_order INTEGER NOT NULL DEFAULT 1,
    welcome_title TEXT NOT NULL DEFAULT 'Bienvenido',
    welcome_message TEXT NOT NULL DEFAULT 'Escanea, revisa el menú del día y pide desde tu mesa.',
    updated_at TEXT NOT NULL,
    FOREIGN KEY (table_id) REFERENCES dining_tables(id) ON UPDATE CASCADE ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS service_alerts (
    id TEXT PRIMARY KEY,
    table_id TEXT,
    order_id TEXT,
    type TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'qr',
    status TEXT NOT NULL DEFAULT 'open',
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (table_id) REFERENCES dining_tables(id) ON UPDATE CASCADE ON DELETE SET NULL,
    FOREIGN KEY (order_id) REFERENCES pos_orders(id) ON UPDATE CASCADE ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS pos_order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    menu_item_id TEXT NOT NULL,
    product_name_snapshot TEXT NOT NULL,
    unit_price_snapshot REAL NOT NULL,
    quantity INTEGER NOT NULL,
    notes TEXT,
    line_subtotal_amount REAL NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES pos_orders(id) ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON UPDATE CASCADE ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS pos_order_status_history (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT NOT NULL,
    changed_by TEXT,
    source TEXT NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES pos_orders(id) ON UPDATE CASCADE ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS app_users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    pin_hash TEXT NOT NULL,
    shift_label TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_roles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    actor TEXT NOT NULL,
    permissions_json TEXT NOT NULL,
    is_system INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_sessions (
    id TEXT PRIMARY KEY,
    terminal_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    started_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    ended_at TEXT,
    FOREIGN KEY (user_id) REFERENCES app_users(id) ON UPDATE CASCADE ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS app_activation (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    activated INTEGER NOT NULL DEFAULT 0,
    activation_code_hash TEXT,
    activated_at TEXT,
    updated_at TEXT NOT NULL
  );
`);

const appUserColumns = db.prepare('PRAGMA table_info(app_users)').all();
if (!appUserColumns.some((column) => column.name === 'role_id')) {
  db.exec("ALTER TABLE app_users ADD COLUMN role_id TEXT");
}
if (appUserColumns.some((column) => column.name === 'role') && !appUserColumns.some((column) => column.name === 'role_id')) {
  db.exec("ALTER TABLE app_users ADD COLUMN role_id TEXT");
}

const diningTableColumns = db.prepare('PRAGMA table_info(dining_tables)').all();
if (!diningTableColumns.some((column) => column.name === 'name')) {
  db.exec('ALTER TABLE dining_tables ADD COLUMN name TEXT');
}
if (!diningTableColumns.some((column) => column.name === 'location_type')) {
  db.exec("ALTER TABLE dining_tables ADD COLUMN location_type TEXT NOT NULL DEFAULT 'mesa'");
}
if (!diningTableColumns.some((column) => column.name === 'sort_order')) {
  db.exec('ALTER TABLE dining_tables ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
}

const posOrderColumns = db.prepare('PRAGMA table_info(pos_orders)').all();
if (!posOrderColumns.some((column) => column.name === 'account_index')) {
  db.exec('ALTER TABLE pos_orders ADD COLUMN account_index INTEGER NOT NULL DEFAULT 1');
}
if (!posOrderColumns.some((column) => column.name === 'account_label')) {
  db.exec("ALTER TABLE pos_orders ADD COLUMN account_label TEXT NOT NULL DEFAULT 'Cuenta 1'");
}
if (!posOrderColumns.some((column) => column.name === 'billing_status')) {
  db.exec("ALTER TABLE pos_orders ADD COLUMN billing_status TEXT NOT NULL DEFAULT 'in_progress'");
}
if (!posOrderColumns.some((column) => column.name === 'discount_code')) {
  db.exec('ALTER TABLE pos_orders ADD COLUMN discount_code TEXT');
}
if (!posOrderColumns.some((column) => column.name === 'discount_type')) {
  db.exec("ALTER TABLE pos_orders ADD COLUMN discount_type TEXT NOT NULL DEFAULT 'percent'");
}
if (!posOrderColumns.some((column) => column.name === 'discount_value')) {
  db.exec('ALTER TABLE pos_orders ADD COLUMN discount_value REAL NOT NULL DEFAULT 0');
}
if (!posOrderColumns.some((column) => column.name === 'discount_amount')) {
  db.exec('ALTER TABLE pos_orders ADD COLUMN discount_amount REAL NOT NULL DEFAULT 0');
}
if (!posOrderColumns.some((column) => column.name === 'paid_at')) {
  db.exec('ALTER TABLE pos_orders ADD COLUMN paid_at TEXT');
}

const countCategories = db.prepare('SELECT COUNT(*) as total FROM categories');
const countTables = db.prepare('SELECT COUNT(*) as total FROM dining_tables');
const insertCategory = db.prepare('INSERT INTO categories (id, label, emoji, sort_order) VALUES (?, ?, ?, ?)');
const insertItem = db.prepare(`
  INSERT INTO menu_items (id, name, description, category_id, price, original_price, image, tags_json, popular, sort_order)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertTable = db.prepare(`
  INSERT INTO dining_tables (id, number, name, location_type, sort_order, seats, status, waiter, active_order_id, reserved_for, reserved_at, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertOrder = db.prepare(`
  INSERT INTO pos_orders (id, number, table_id, account_index, account_label, waiter, guests, notes, status, billing_status, discount_code, discount_type, discount_value, discount_amount, flat_fee, vat_rate, serving_fee_rate, subtotal_amount, vat_amount, serving_amount, flat_total_amount, total_amount, opened_at, paid_at, closed_at, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertOrderItem = db.prepare(`
  INSERT INTO pos_order_items (id, order_id, menu_item_id, product_name_snapshot, unit_price_snapshot, quantity, notes, line_subtotal_amount, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertOrderStatusHistory = db.prepare(`
  INSERT INTO pos_order_status_history (id, order_id, from_status, to_status, changed_by, source, note, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertAppUser = db.prepare(`
  INSERT INTO app_users (id, name, email, role_id, status, pin_hash, shift_label, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertAppRole = db.prepare(`
  INSERT INTO app_roles (id, name, actor, permissions_json, is_system, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
const insertAppSession = db.prepare(`
  INSERT INTO app_sessions (id, terminal_id, user_id, started_at, last_seen_at, ended_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const operationsEventClients = new Set();

function normalizeEventClient(value) {
  const normalized = String(value ?? '').trim();
  return normalized || 'all';
}

function normalizeEventActor(value) {
  const normalized = String(value ?? '').trim();
  return normalized || 'all';
}

function createOperationsEvent(type, overrides = {}) {
  const scopeMap = {
    connected: ['connection'],
    'order-opened': ['orders', 'tables', 'waiter'],
    'order-item-added': ['orders', 'waiter'],
    'order-item-updated': ['orders', 'waiter'],
    'order-item-deleted': ['orders', 'waiter'],
    'order-guests-updated': ['orders', 'waiter'],
    'order-status-updated': ['orders', 'kitchen', 'tables'],
    'order-sent-to-kitchen': ['orders', 'kitchen', 'waiter'],
    'order-account-created': ['orders', 'waiter', 'billing'],
    'order-account-selected': ['orders', 'waiter', 'billing'],
    'order-account-split': ['orders', 'waiter', 'billing'],
    'order-discount-updated': ['orders', 'billing'],
    'order-paid': ['orders', 'billing', 'tables'],
    'order-closed': ['orders', 'billing', 'tables'],
    'table-created': ['tables'],
    'table-updated': ['tables'],
    'table-deleted': ['tables'],
    'tables-reordered': ['tables'],
    'table-status-updated': ['tables', 'waiter'],
    'table-transferred': ['tables', 'waiter'],
    'service-alert-created': ['alerts', 'waiter'],
    'service-alert-resolved': ['alerts', 'waiter'],
    'customer-qr-order-created': ['orders', 'waiter', 'public-qr'],
    'qr-settings-updated': ['public-qr', 'tables'],
    'settings-updated': ['settings'],
    'design-theme-updated': ['theme'],
  };

  const clientMap = {
    connected: 'all',
    'order-opened': 'all',
    'order-item-added': 'all',
    'order-item-updated': 'all',
    'order-item-deleted': 'all',
    'order-guests-updated': 'all',
    'order-status-updated': 'all',
    'order-sent-to-kitchen': 'all',
    'order-account-created': 'waiter-apk',
    'order-account-selected': 'waiter-apk',
    'order-account-split': 'waiter-apk',
    'order-discount-updated': 'pos-main',
    'order-paid': 'pos-main',
    'order-closed': 'all',
    'table-created': 'all',
    'table-updated': 'all',
    'table-deleted': 'all',
    'tables-reordered': 'all',
    'table-status-updated': 'all',
    'table-transferred': 'waiter-apk',
    'service-alert-created': 'waiter-apk',
    'service-alert-resolved': 'waiter-apk',
    'customer-qr-order-created': 'all',
    'qr-settings-updated': 'public-qr',
    'settings-updated': 'all',
    'design-theme-updated': 'all',
  };

  return {
    type,
    timestamp: nowIso(),
    client: clientMap[type] ?? 'all',
    actor: 'all',
    scopes: scopeMap[type] ?? [],
    ...overrides,
  };
}

const DEFAULT_OPERATIONAL_SETTINGS = Object.freeze({
  restaurantName: 'Ristorante UI',
  currencyCode: 'COP',
  vatRate: 0,
  servingFeeRate: 0.10,
  flatFeePerGuest: 5000,
  autoCloseAccounts: false,
  printReceipts: true,
});

const DEFAULT_DESIGN_THEME = Object.freeze({
  mode: 'light',
  light: {
    '--bg-base': '#F5F3EF',
    '--bg-surface': '#FFFFFF',
    '--bg-card': '#EDEAE4',
    '--bg-sidebar': '#E8E5DF',
    '--bg-input': '#FFFFFF',
    '--bg-overlay': 'rgba(0,0,0,0.42)',
    '--bg-hover': 'rgba(0,0,0,0.04)',
    '--accent': '#C9963A',
    '--accent-hover': '#B8842E',
    '--accent-subtle': 'rgba(201,150,58,0.12)',
    '--accent-fg': '#FFFFFF',
    '--text-primary': '#0F0F0F',
    '--text-secondary': '#4A4A4A',
    '--text-muted': '#888888',
    '--text-disabled': '#BBBBBB',
    '--text-on-accent': '#FFFFFF',
    '--border': '#DDDAD4',
    '--border-strong': '#C8C5BF',
    '--border-focus': '#C9963A',
    '--success': '#2E7D52',
    '--success-bg': '#EBF6F0',
    '--warning': '#A05F00',
    '--warning-bg': '#FFF4DE',
    '--error': '#C0392B',
    '--error-bg': '#FDEDEC',
    '--info': '#1A6EBD',
    '--info-bg': '#E8F2FD',
    '--status-available': '#2E7D52',
    '--status-occupied': '#C9963A',
    '--status-reserved': '#1A6EBD',
    '--status-cleaning': '#888888',
    '--font-display': "'DM Sans', system-ui, sans-serif",
    '--font-body': "'Inter', system-ui, sans-serif",
    '--font-mono': "'DM Mono', 'Courier New', monospace",
    '--text-2xs': '0.625rem',
    '--text-xs': '0.6875rem',
    '--text-sm': '0.8125rem',
    '--text-base': '0.9375rem',
    '--text-lg': '1.0625rem',
    '--text-xl': '1.25rem',
    '--text-2xl': '1.5rem',
    '--text-3xl': '1.875rem',
    '--text-4xl': '2.375rem',
    '--leading-tight': '1.2',
    '--leading-snug': '1.375',
    '--leading-normal': '1.5',
    '--leading-relaxed': '1.65',
    '--radius-xs': '4px',
    '--radius-sm': '8px',
    '--radius-md': '12px',
    '--radius-lg': '16px',
    '--radius-xl': '24px',
    '--radius-full': '9999px',
    '--button-radius': '10px',
    '--button-font-weight': '500',
    '--button-letter-spacing': '0em',
    '--button-text-transform': 'none',
    '--button-shadow': 'none',
    '--input-radius': '10px',
    '--input-border-width': '1px',
    '--input-padding-y': '0.5rem',
    '--input-padding-x': '0.75rem',
    '--badge-radius': '9999px',
    '--badge-font-weight': '500',
    '--badge-letter-spacing': '0em',
    '--card-radius': '14px',
    '--card-border-width': '1px',
    '--card-shadow': 'none',
    '--shadow-xs': '0 1px 2px rgba(0,0,0,0.05)',
    '--shadow-sm': '0 1px 4px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.05)',
    '--shadow-md': '0 4px 12px rgba(0,0,0,0.10), 0 2px 4px rgba(0,0,0,0.06)',
    '--shadow-lg': '0 8px 24px rgba(0,0,0,0.12), 0 4px 8px rgba(0,0,0,0.07)',
    '--shadow-xl': '0 20px 48px rgba(0,0,0,0.15)',
    '--sidebar-w': '60px',
    '--topbar-h': '56px',
    '--order-panel-w': '316px',
    '--grid-gap': '16px',
    '--grid-gap-sm': '8px',
    '--grid-gap-lg': '24px',
  },
  dark: {
    '--bg-base': '#0D0D0D',
    '--bg-surface': '#161616',
    '--bg-card': '#1E1E1E',
    '--bg-sidebar': '#111111',
    '--bg-input': '#1A1A1A',
    '--bg-overlay': 'rgba(0,0,0,0.72)',
    '--bg-hover': 'rgba(255,255,255,0.04)',
    '--accent': '#D4A843',
    '--accent-hover': '#E8BC5A',
    '--accent-subtle': 'rgba(212,168,67,0.15)',
    '--accent-fg': '#111111',
    '--text-primary': '#F0F0F0',
    '--text-secondary': '#A0A0A0',
    '--text-muted': '#5A5A5A',
    '--text-disabled': '#333333',
    '--text-on-accent': '#111111',
    '--border': '#242424',
    '--border-strong': '#363636',
    '--border-focus': '#D4A843',
    '--success': '#4CAF50',
    '--success-bg': '#132218',
    '--warning': '#FF9800',
    '--warning-bg': '#251800',
    '--error': '#F44336',
    '--error-bg': '#220E0E',
    '--info': '#42A5F5',
    '--info-bg': '#081A28',
    '--status-available': '#4CAF50',
    '--status-occupied': '#D4A843',
    '--status-reserved': '#42A5F5',
    '--status-cleaning': '#7A7A7A',
    '--font-display': "'DM Sans', system-ui, sans-serif",
    '--font-body': "'Inter', system-ui, sans-serif",
    '--font-mono': "'DM Mono', 'Courier New', monospace",
    '--text-2xs': '0.625rem',
    '--text-xs': '0.6875rem',
    '--text-sm': '0.8125rem',
    '--text-base': '0.9375rem',
    '--text-lg': '1.0625rem',
    '--text-xl': '1.25rem',
    '--text-2xl': '1.5rem',
    '--text-3xl': '1.875rem',
    '--text-4xl': '2.375rem',
    '--leading-tight': '1.2',
    '--leading-snug': '1.375',
    '--leading-normal': '1.5',
    '--leading-relaxed': '1.65',
    '--radius-xs': '4px',
    '--radius-sm': '8px',
    '--radius-md': '12px',
    '--radius-lg': '16px',
    '--radius-xl': '24px',
    '--radius-full': '9999px',
    '--button-radius': '10px',
    '--button-font-weight': '500',
    '--button-letter-spacing': '0em',
    '--button-text-transform': 'none',
    '--button-shadow': 'none',
    '--input-radius': '10px',
    '--input-border-width': '1px',
    '--input-padding-y': '0.5rem',
    '--input-padding-x': '0.75rem',
    '--badge-radius': '9999px',
    '--badge-font-weight': '500',
    '--badge-letter-spacing': '0em',
    '--card-radius': '14px',
    '--card-border-width': '1px',
    '--card-shadow': 'none',
    '--shadow-xs': '0 1px 2px rgba(0,0,0,0.45)',
    '--shadow-sm': '0 1px 4px rgba(0,0,0,0.55), 0 1px 2px rgba(0,0,0,0.40)',
    '--shadow-md': '0 4px 12px rgba(0,0,0,0.65), 0 2px 4px rgba(0,0,0,0.45)',
    '--shadow-lg': '0 8px 24px rgba(0,0,0,0.75), 0 4px 8px rgba(0,0,0,0.55)',
    '--shadow-xl': '0 20px 48px rgba(0,0,0,0.85)',
    '--sidebar-w': '60px',
    '--topbar-h': '56px',
    '--order-panel-w': '316px',
    '--grid-gap': '16px',
    '--grid-gap-sm': '8px',
    '--grid-gap-lg': '24px',
  },
});

const DEFAULT_ACTIVATION_CODE = 'POS-RESTAURANTE-2026';

const ROLE_PERMISSION_MATRIX = Object.freeze({
  administrador: ['screen.pos', 'screen.tables', 'screen.kitchen', 'screen.reports', 'screen.settings', 'screen.design-system', 'screen.mobile', 'order.create', 'order.edit', 'order.discount', 'order.pay', 'order.close', 'order.split-account', 'table.open', 'table.update', 'table.status', 'table.create', 'table.delete', 'table.reorder', 'kitchen.advance', 'reports.view', 'settings.manage', 'catalog.manage', 'staff.manage'],
  cajero: ['screen.pos', 'screen.tables', 'screen.reports', 'order.pay', 'order.close', 'reports.view'],
  mesero: ['screen.pos', 'screen.tables', 'screen.kitchen', 'screen.mobile', 'order.create', 'order.edit', 'order.split-account', 'table.open', 'table.update', 'table.status'],
  cocina: ['screen.kitchen', 'kitchen.advance'],
  contador: ['screen.reports', 'reports.view'],
});

const DEFAULT_APP_ROLES = Object.freeze([
  { id: 'rol-admin', name: 'Administrador', actor: 'administrador', permissions: ROLE_PERMISSION_MATRIX.administrador, isSystem: 1 },
  { id: 'rol-cajero', name: 'Cajero', actor: 'cajero', permissions: ROLE_PERMISSION_MATRIX.cajero, isSystem: 1 },
  { id: 'rol-mesero', name: 'Mesero', actor: 'mesero', permissions: ROLE_PERMISSION_MATRIX.mesero, isSystem: 1 },
  { id: 'rol-cocina', name: 'Cocina', actor: 'cocina', permissions: ROLE_PERMISSION_MATRIX.cocina, isSystem: 1 },
  { id: 'rol-contador', name: 'Contador', actor: 'contador', permissions: ROLE_PERMISSION_MATRIX.contador, isSystem: 1 },
]);

const DEFAULT_APP_USERS = Object.freeze([
  { id: 'usr-admin', name: 'Laura Admin', email: 'admin@resto.local', roleId: 'rol-admin', status: 'active', pin: '1234', shiftLabel: 'Administración general' },
]);

function slugify(value) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function parseTags(value) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseJsonArray(value) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapCategory(row) {
  return {
    id: row.id,
    label: row.label,
    emoji: row.emoji,
    sortOrder: row.sort_order,
  };
}

function mapMenuItem(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category_id,
    price: row.price,
    originalPrice: row.original_price ?? undefined,
    image: row.image,
    tags: parseTags(row.tags_json),
    popular: Boolean(row.popular),
    sortOrder: row.sort_order,
  };
}

function mapOperationalSettings(row) {
  return {
    restaurantName: row.restaurant_name,
    currencyCode: row.currency_code,
    vatRate: Number(row.vat_rate ?? 0),
    servingFeeRate: Number(row.serving_fee_rate ?? 0),
    flatFeePerGuest: roundMoney(row.flat_fee_per_guest ?? 0),
    autoCloseAccounts: Boolean(row.auto_close_accounts),
    printReceipts: Boolean(row.print_receipts),
  };
}

function safeParseThemeVars(value, defaults) {
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...defaults };
    }

    const merged = { ...defaults };
    for (const [key, entry] of Object.entries(parsed)) {
      if (typeof entry === 'string' && key in defaults) {
        merged[key] = entry;
      }
    }
    return merged;
  } catch {
    return { ...defaults };
  }
}

function mapDesignThemeSettings(row) {
  return {
    mode: row?.active_mode === 'dark' ? 'dark' : 'light',
    light: safeParseThemeVars(row?.light_vars_json, DEFAULT_DESIGN_THEME.light),
    dark: safeParseThemeVars(row?.dark_vars_json, DEFAULT_DESIGN_THEME.dark),
  };
}

function mapQrTableSettings(row, table) {
  return {
    tableId: row?.table_id ?? table.id,
    enabled: Boolean(row?.enabled ?? 1),
    defaultMode: row?.default_mode ?? 'menu',
    allowCallWaiter: Boolean(row?.allow_call_waiter ?? 1),
    allowViewAccount: Boolean(row?.allow_view_account ?? 1),
    allowSelfOrder: Boolean(row?.allow_self_order ?? 1),
    welcomeTitle: row?.welcome_title ?? 'Bienvenido',
    welcomeMessage: row?.welcome_message ?? 'Escanea, revisa el menú del día y pide desde tu mesa.',
    updatedAt: row?.updated_at ?? nowIso(),
  };
}

function mapServiceAlert(row) {
  return {
    id: row.id,
    tableId: row.table_id ?? undefined,
    tableNumber: row.table_number ?? undefined,
    tableName: row.table_name ?? undefined,
    orderId: row.order_id ?? undefined,
    type: row.type,
    source: row.source,
    status: row.status,
    message: row.message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapActivation(row) {
  return {
    activated: Boolean(row?.activated),
    activatedAt: row?.activated_at ?? undefined,
  };
}

function mapAppRole(row) {
  return {
    id: row.role_id ?? row.id,
    name: row.role_name ?? row.name,
    actor: row.actor,
    permissions: parseJsonArray(row.permissions_json),
    isSystem: Boolean(row.is_system),
  };
}

function mapAppUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    roleId: row.role_id,
    roleName: row.role_name ?? row.name,
    actor: row.actor,
    status: row.status,
    pinConfigured: Boolean(row.pin_hash),
    shiftLabel: row.shift_label ?? undefined,
  };
}

function mapSession(row) {
  return {
    id: row.session_id,
    terminalId: row.terminal_id,
    userId: row.user_id,
    startedAt: row.started_at,
    lastSeenAt: row.last_seen_at,
    user: mapAppUser(row),
  };
}

function nowIso() {
  return new Date().toISOString();
}

function hashPin(pin) {
  return `pin:${String(pin).trim()}`;
}

function comparePin(rawPin, pinHash) {
  return hashPin(rawPin) === pinHash;
}

function getActivationRow() {
  return db.prepare('SELECT * FROM app_activation WHERE id = 1').get();
}

function ensureOperationalSettingsRow() {
  const existing = db.prepare('SELECT id FROM operational_settings WHERE id = 1').get();
  if (existing) {
    return;
  }

  db.prepare(`
    INSERT INTO operational_settings (id, restaurant_name, currency_code, vat_rate, serving_fee_rate, flat_fee_per_guest, auto_close_accounts, print_receipts, updated_at)
    VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    DEFAULT_OPERATIONAL_SETTINGS.restaurantName,
    DEFAULT_OPERATIONAL_SETTINGS.currencyCode,
    DEFAULT_OPERATIONAL_SETTINGS.vatRate,
    DEFAULT_OPERATIONAL_SETTINGS.servingFeeRate,
    DEFAULT_OPERATIONAL_SETTINGS.flatFeePerGuest,
    DEFAULT_OPERATIONAL_SETTINGS.autoCloseAccounts ? 1 : 0,
    DEFAULT_OPERATIONAL_SETTINGS.printReceipts ? 1 : 0,
    nowIso(),
  );
}

function ensureDesignThemeRow() {
  const existing = db.prepare('SELECT id FROM design_theme_settings WHERE id = 1').get();
  if (existing) {
    return;
  }

  db.prepare(`
    INSERT INTO design_theme_settings (id, active_mode, light_vars_json, dark_vars_json, updated_at)
    VALUES (1, ?, ?, ?, ?)
  `).run(
    DEFAULT_DESIGN_THEME.mode,
    JSON.stringify(DEFAULT_DESIGN_THEME.light),
    JSON.stringify(DEFAULT_DESIGN_THEME.dark),
    nowIso(),
  );
}

function ensureQrSettingsRows() {
  const tables = db.prepare('SELECT id FROM dining_tables ORDER BY sort_order ASC, number ASC').all();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO qr_table_settings (table_id, enabled, default_mode, allow_call_waiter, allow_view_account, allow_self_order, welcome_title, welcome_message, updated_at)
    VALUES (?, 1, 'menu', 1, 1, 1, 'Bienvenido', 'Escanea, revisa el menú del día y pide desde tu mesa.', ?)
  `);
  const timestamp = nowIso();
  const transaction = db.transaction(() => {
    for (const table of tables) {
      insert.run(table.id, timestamp);
    }
  });
  transaction();
}

function getOperationalSettings() {
  ensureOperationalSettingsRow();
  return mapOperationalSettings(db.prepare('SELECT * FROM operational_settings WHERE id = 1').get());
}

function getDesignThemeSettings() {
  ensureDesignThemeRow();
  return mapDesignThemeSettings(db.prepare('SELECT * FROM design_theme_settings WHERE id = 1').get());
}

function buildPublicQrPath(table, mode) {
  const params = new URLSearchParams();
  params.set('entry', 'qr');
  params.set('tableId', table.id);
  params.set('tableNumber', String(table.number));
  params.set('mode', mode);
  return `#/mobile?${params.toString()}`;
}

function getQrSettingsForTable(tableId) {
  ensureQrSettingsRows();
  const tableRow = getTableRows().find((row) => row.id === tableId);
  if (!tableRow) {
    return null;
  }

  const settingsRow = db.prepare('SELECT * FROM qr_table_settings WHERE table_id = ?').get(tableId);
  return {
    table: mapTable(tableRow),
    settings: mapQrTableSettings(settingsRow, mapTable(tableRow)),
  };
}

function getQrTablesPayload() {
  ensureQrSettingsRows();
  const rows = getTableRows();
  const settingsByTableId = new Map(
    db.prepare('SELECT * FROM qr_table_settings').all().map((row) => [row.table_id, row]),
  );

  return {
    tables: rows.map((row) => {
    const table = mapTable(row);
    const settings = mapQrTableSettings(settingsByTableId.get(table.id), table);
    return {
      table,
      settings,
      publicPath: buildPublicQrPath(table, settings.defaultMode),
    };
    }),
  };
}

function buildServiceAlertId() {
  return `alert-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createServiceAlert({ tableId = null, orderId = null, type, source = 'qr', message }) {
  const timestamp = nowIso();
  const alertId = buildServiceAlertId();
  db.prepare(`
    INSERT INTO service_alerts (id, table_id, order_id, type, source, status, message, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?)
  `).run(alertId, tableId, orderId, type, source, message, timestamp, timestamp);
  notifyOperationsUpdated('service-alert-created');
  return alertId;
}

function getServiceAlertsPayload() {
  return db.prepare(`
    SELECT a.*, t.number as table_number, t.name as table_name
    FROM service_alerts a
    LEFT JOIN dining_tables t ON t.id = a.table_id
    WHERE a.status = 'open'
    ORDER BY a.created_at DESC
  `).all().map(mapServiceAlert);
}

function resolvePublicTablePayload(tableId) {
  const qrConfig = getQrSettingsForTable(tableId);
  if (!qrConfig) {
    return null;
  }

  const { table, settings } = qrConfig;
  const catalog = getCatalog();
  const activeOrder = table.orderId ? getOrderById(table.orderId) : null;
  const accounts = db.prepare(`
    SELECT id
    FROM pos_orders
    WHERE table_id = ? AND status != 'closed'
    ORDER BY account_index ASC, opened_at ASC
  `).all(table.id).map((row) => getOrderById(row.id)).filter(Boolean);

  return {
    restaurantName: getOperationalSettings().restaurantName,
    table,
    settings,
    menu: catalog.items,
    accounts,
    activeOrder,
  };
}

function ensureActivationRow() {
  const existing = getActivationRow();
  if (existing) {
    return;
  }

  db.prepare('INSERT INTO app_activation (id, activated, activation_code_hash, activated_at, updated_at) VALUES (1, 0, ?, NULL, ?)').run(hashPin(DEFAULT_ACTIVATION_CODE), nowIso());
}

function getActivationStatus() {
  ensureActivationRow();
  return mapActivation(getActivationRow());
}

function ensureRolesSeeded() {
  const totalRoles = db.prepare('SELECT COUNT(*) as total FROM app_roles').get().total;
  if (totalRoles > 0) {
    return;
  }

  const timestamp = nowIso();
  const transaction = db.transaction(() => {
    for (const role of DEFAULT_APP_ROLES) {
      insertAppRole.run(role.id, role.name, role.actor, JSON.stringify(role.permissions), role.isSystem, timestamp, timestamp);
    }
  });

  transaction();
}

function ensureAppUsersSeeded() {
  ensureRolesSeeded();
  const totalUsers = db.prepare('SELECT COUNT(*) as total FROM app_users').get().total;
  if (totalUsers > 0) {
    return;
  }

  const timestamp = nowIso();
  const transaction = db.transaction(() => {
    for (const user of DEFAULT_APP_USERS) {
      insertAppUser.run(user.id, user.name, user.email, user.roleId, user.status, hashPin(user.pin), user.shiftLabel, timestamp, timestamp);
    }
  });

  transaction();
}

function buildSessionId() {
  return `ses-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function resolveTerminalId(value) {
  const normalized = String(value ?? '').trim();
  return normalized || 'terminal-admin';
}

function getUsersPayload() {
  ensureActivationRow();
  ensureAppUsersSeeded();
  return {
    activation: getActivationStatus(),
    roles: db.prepare('SELECT * FROM app_roles ORDER BY is_system DESC, name ASC').all().map(mapAppRole),
    users: db.prepare(`
      SELECT u.*, r.id as role_id, r.name as role_name, r.actor, r.permissions_json, r.is_system
      FROM app_users u
      INNER JOIN app_roles r ON r.id = u.role_id
      ORDER BY u.name ASC
    `).all().map(mapAppUser),
  };
}

function getActiveSessionByTerminal(terminalId) {
  ensureActivationRow();
  ensureAppUsersSeeded();
  const row = db.prepare(`
    SELECT s.id as session_id, s.terminal_id, s.user_id, s.started_at, s.last_seen_at,
           u.id, u.name, u.email, u.status, u.pin_hash, u.shift_label, u.role_id,
           r.name as role_name, r.actor, r.permissions_json, r.is_system
    FROM app_sessions s
    INNER JOIN app_users u ON u.id = s.user_id
    INNER JOIN app_roles r ON r.id = u.role_id
    WHERE s.terminal_id = ? AND s.ended_at IS NULL
    ORDER BY s.started_at DESC
    LIMIT 1
  `).get(terminalId);

  return row ? mapSession(row) : null;
}

function getUserById(userId) {
  if (!userId) {
    return null;
  }

  return db.prepare(`
    SELECT u.*, r.id as role_id, r.name as role_name, r.actor, r.permissions_json, r.is_system
    FROM app_users u
    INNER JOIN app_roles r ON r.id = u.role_id
    WHERE u.id = ?
  `).get(userId);
}

function endActiveSessionByTerminal(terminalId) {
  db.prepare('UPDATE app_sessions SET ended_at = ?, last_seen_at = ? WHERE terminal_id = ? AND ended_at IS NULL').run(nowIso(), nowIso(), terminalId);
}

function touchActiveSessionByTerminal(terminalId) {
  db.prepare('UPDATE app_sessions SET last_seen_at = ? WHERE terminal_id = ? AND ended_at IS NULL').run(nowIso(), terminalId);
}

function getSessionRolePermissions(session) {
  return session?.user?.actor ? (ROLE_PERMISSION_MATRIX[session.user.actor] ?? []) : [];
}

function requireActivation(req, res, next) {
  const activation = getActivationStatus();
  if (!activation.activated) {
    return res.status(403).json({ message: 'El sistema POS aún no ha sido activado con un código válido.' });
  }
  return next();
}

function requireOperationalSession(req, res, next) {
  const terminalId = resolveTerminalId(req.header('x-pos-terminal-id') ?? req.query?.terminalId ?? req.body?.terminalId);
  const session = getActiveSessionByTerminal(terminalId);
  if (!session) {
    return res.status(401).json({ message: 'No existe una sesión local activa para este terminal.' });
  }

  touchActiveSessionByTerminal(terminalId);
  req.posSession = session;
  return next();
}

function requireAllowedActors(actors) {
  return (req, res, next) => {
    const session = req.posSession;
    if (!session) {
      return res.status(401).json({ message: 'No existe una sesión local activa para este terminal.' });
    }

    if (!actors.includes(session.user.actor)) {
      return res.status(403).json({ message: 'El rol operativo actual no tiene acceso a este cliente especializado.' });
    }

    return next();
  };
}

function requirePermission(permission) {
  return (req, res, next) => {
    const terminalId = resolveTerminalId(req.header('x-pos-terminal-id') ?? req.query?.terminalId ?? req.body?.terminalId);
    const session = getActiveSessionByTerminal(terminalId);
    if (!session) {
      return res.status(401).json({ message: 'No existe una sesión local activa para este terminal.' });
    }

    const permissions = getSessionRolePermissions(session);
    if (!permissions.includes(permission)) {
      return res.status(403).json({ message: 'El rol operativo actual no tiene permiso para ejecutar esta acción.' });
    }

    touchActiveSessionByTerminal(terminalId);
    req.posSession = session;
    return next();
  };
}

function notifyOperationsUpdated(type = 'operations-updated', overrides = {}) {
  const event = createOperationsEvent(type, overrides);
  const payload = `event: operations-updated\ndata: ${JSON.stringify(event)}\n\n`;
  for (const client of operationsEventClients) {
    const matchesClient = client.client === 'all' || event.client === 'all' || client.client === event.client;
    const matchesActor = client.actor === 'all' || event.actor === 'all' || client.actor === event.actor;
    const matchesTerminal = !event.terminalId || !client.terminalId || client.terminalId === event.terminalId;
    if (matchesClient && matchesActor && matchesTerminal) {
      client.response.write(payload);
    }
  }
}

function normalizeTableName(number) {
  return `Mesa ${String(number).padStart(2, '0')}`;
}

function buildDefaultTableName(locationType, number) {
  const prefix = locationType === 'barra'
    ? 'Barra'
    : locationType === 'terraza'
      ? 'Terraza'
      : locationType === 'salon'
        ? 'Salón'
        : 'Mesa';

  return `${prefix} ${String(number).padStart(2, '0')}`;
}

function buildTableId(number) {
  return `t${number}`;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function buildOrderStatusEventId() {
  return `hist-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildOrderItemId() {
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function mapTable(row) {
  return {
    id: row.id,
    number: row.number,
    name: row.name ?? buildDefaultTableName(row.location_type ?? 'mesa', row.number),
    locationType: row.location_type ?? 'mesa',
    sortOrder: row.sort_order ?? 0,
    seats: row.seats,
    status: row.status,
    waiter: row.waiter ?? undefined,
    orderId: row.active_order_id ?? undefined,
    currentOrderNumber: row.order_number ?? undefined,
    currentOrderTotal: row.total_amount ?? undefined,
    currentOrderOpenedAt: row.opened_at ?? undefined,
    activeAccountCount: row.active_account_count ?? 0,
    reservedFor: row.reserved_for ?? undefined,
    reservedAt: row.reserved_at ?? undefined,
  };
}

function mapOrderItem(row) {
  return {
    id: row.id,
    menuItemId: row.menu_item_id,
    productName: row.product_name_snapshot,
    unitPrice: row.unit_price_snapshot,
    quantity: row.quantity,
    notes: row.notes ?? undefined,
    subtotal: row.line_subtotal_amount,
  };
}

function mapOrder(row, items) {
  return {
    id: row.id,
    number: row.number,
    tableId: row.table_id ?? undefined,
    tableNumber: row.table_number ?? undefined,
    accountLabel: row.account_label ?? `Cuenta ${row.account_index ?? 1}`,
    accountIndex: row.account_index ?? 1,
    waiter: row.waiter,
    guests: row.guests,
    notes: row.notes ?? undefined,
    status: row.status,
    billingStatus: row.billing_status ?? 'in_progress',
    discountCode: row.discount_code ?? undefined,
    discountType: row.discount_type ?? 'percent',
    discountValue: Number(row.discount_value ?? 0),
    discountAmount: roundMoney(row.discount_amount ?? 0),
    flatFee: row.flat_fee,
    vatRate: row.vat_rate,
    servingFeeRate: row.serving_fee_rate,
    subtotal: row.subtotal_amount,
    vat: row.vat_amount,
    serving: row.serving_amount,
    flatTotal: row.flat_total_amount,
    total: row.total_amount,
    paidAt: row.paid_at ?? undefined,
    items,
    openedAt: row.opened_at,
    updatedAt: row.updated_at,
  };
}

ensureOperationalSettingsRow();
ensureActivationRow();
ensureAppUsersSeeded();
ensureDesignThemeRow();
ensureQrSettingsRows();

function getTableRows() {
  return db.prepare(`
    SELECT t.id, t.number, t.name, t.location_type, t.sort_order, t.seats, t.status, t.waiter, t.active_order_id, t.reserved_for, t.reserved_at,
           o.number as order_number, o.total_amount, o.opened_at,
           (
             SELECT COUNT(*)
             FROM pos_orders oo
             WHERE oo.table_id = t.id AND oo.status != 'closed'
           ) as active_account_count
    FROM dining_tables t
    LEFT JOIN pos_orders o ON o.id = t.active_order_id
    ORDER BY t.sort_order ASC, t.number ASC
  `).all();
}

function getTablesPayload() {
  return {
    tables: getTableRows().map(mapTable),
    storage: {
      databasePath,
    },
  };
}

function getOrderById(orderId) {
  const orderRow = db.prepare(`
    SELECT o.*, t.number as table_number
    FROM pos_orders o
    LEFT JOIN dining_tables t ON t.id = o.table_id
    WHERE o.id = ?
  `).get(orderId);

  if (!orderRow) {
    return null;
  }

  const items = db.prepare(`
    SELECT id, menu_item_id, product_name_snapshot, unit_price_snapshot, quantity, notes, line_subtotal_amount
    FROM pos_order_items
    WHERE order_id = ?
    ORDER BY created_at ASC
  `).all(orderId).map(mapOrderItem);

  return mapOrder(orderRow, items);
}

function getActiveOrdersPayload() {
  const orderRows = db.prepare(`
    SELECT o.*, t.number as table_number
    FROM pos_orders o
    LEFT JOIN dining_tables t ON t.id = o.table_id
    WHERE o.status != 'closed'
    ORDER BY o.opened_at ASC
  `).all();

  return {
    orders: orderRows.map((row) => getOrderById(row.id)).filter(Boolean),
  };
}

function getAccountsForTable(tableId) {
  return db.prepare(`
    SELECT id
    FROM pos_orders
    WHERE table_id = ? AND status != 'closed'
    ORDER BY account_index ASC, opened_at ASC
  `).all(tableId).map((row) => getOrderById(row.id)).filter(Boolean);
}

function getOrderTimeline(orderId) {
  return db.prepare(`
    SELECT id, from_status, to_status, changed_by, source, note, created_at
    FROM pos_order_status_history
    WHERE order_id = ?
    ORDER BY created_at ASC
  `).all(orderId).map((row) => ({
    id: row.id,
    fromStatus: row.from_status ?? undefined,
    toStatus: row.to_status,
    changedBy: row.changed_by ?? undefined,
    source: row.source,
    note: row.note ?? undefined,
    createdAt: row.created_at,
  }));
}

function getTableServiceAlerts(tableId) {
  return getServiceAlertsPayload().filter((alert) => alert.tableId === tableId);
}

function buildKitchenSummary(order) {
  if (!order) {
    return {
      status: 'idle',
      readyCount: 0,
      pendingCount: 0,
      preparingCount: 0,
      deliveredCount: 0,
    };
  }

  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return {
    status: order.status,
    readyCount: order.status === 'ready' ? itemCount : 0,
    pendingCount: order.status === 'open' ? itemCount : 0,
    preparingCount: order.status === 'preparing' ? itemCount : 0,
    deliveredCount: order.status === 'served' ? itemCount : 0,
  };
}

function createOrderForTable(table, { waiter, guests = 4, notes = null, source = 'pos' }) {
  const createdAt = nowIso();
  const nextOrderNumber = (db.prepare('SELECT COALESCE(MAX(number), 122) as maxNumber FROM pos_orders').get().maxNumber ?? 122) + 1;
  const orderId = `o${nextOrderNumber}`;
  const safeGuests = Math.max(1, Number.parseInt(String(guests ?? 4), 10) || 4);
  const requestedWaiter = String(waiter ?? table.waiter ?? '').trim() || 'Sin asignar';
  const tableWaiter = String(waiter ?? table.waiter ?? '').trim() || null;
  const settings = getOperationalSettings();

  insertOrder.run(orderId, nextOrderNumber, table.id, 1, 'Cuenta 1', requestedWaiter, safeGuests, notes, 'open', 'in_progress', null, 'percent', 0, 0, settings.flatFeePerGuest, settings.vatRate, settings.servingFeeRate, 0, 0, 0, 0, 0, createdAt, null, null, createdAt, createdAt);
  recalculateOrder(orderId);
  db.prepare('UPDATE dining_tables SET status = ?, waiter = ?, active_order_id = ?, reserved_for = ?, reserved_at = ?, updated_at = ? WHERE id = ?').run('occupied', tableWaiter, orderId, null, null, createdAt, table.id);
  appendOrderStatusHistory(orderId, null, 'open', requestedWaiter, source, 'Apertura de mesa y pedido');
  return getOrderById(orderId);
}

function addItemsToOrder(orderId, itemsInput) {
  const lines = Array.isArray(itemsInput) ? itemsInput : [];
  for (const input of lines) {
    const menuItemId = String(input?.menuItemId ?? '').trim();
    const quantity = Math.max(1, Number.parseInt(String(input?.quantity ?? 1), 10) || 1);
    const notes = String(input?.notes ?? '').trim() || null;
    if (!menuItemId) {
      continue;
    }

    const menuItem = db.prepare('SELECT id, name, price FROM menu_items WHERE id = ?').get(menuItemId);
    if (!menuItem) {
      const error = new Error('Uno de los productos enviados no existe en el catálogo local.');
      error.statusCode = 404;
      throw error;
    }

    const existingLine = db.prepare('SELECT * FROM pos_order_items WHERE order_id = ? AND menu_item_id = ? AND COALESCE(notes, \'\') = COALESCE(?, \'\')').get(orderId, menuItemId, notes);
    if (existingLine) {
      const nextQuantity = existingLine.quantity + quantity;
      db.prepare('UPDATE pos_order_items SET quantity = ?, line_subtotal_amount = ?, updated_at = ? WHERE id = ?').run(nextQuantity, roundMoney(menuItem.price * nextQuantity), nowIso(), existingLine.id);
    } else {
      const timestamp = nowIso();
      insertOrderItem.run(buildOrderItemId(), orderId, menuItem.id, menuItem.name, menuItem.price, quantity, notes, roundMoney(menuItem.price * quantity), timestamp, timestamp);
    }
  }

  recalculateOrder(orderId);
}

function ensureWaiterCanOperateTable(session, table) {
  if (!session || !table) {
    return { ok: false, statusCode: 404, message: 'La mesa seleccionada no existe.' };
  }

  if (session.user.actor === 'administrador') {
    return { ok: true };
  }

  const ownName = session.user.name;
  if (table.waiter && table.waiter !== ownName) {
    return { ok: false, statusCode: 403, message: 'La mesa está asignada a otro mesero y no puedes operarla desde este terminal.' };
  }

  return { ok: true };
}

function cloneLineToOrder(targetOrderId, line, quantity) {
  const safeQuantity = Math.max(1, Number.parseInt(String(quantity ?? 0), 10) || 0);
  if (safeQuantity < 1) {
    return;
  }

  db.prepare(`
    INSERT INTO pos_order_items (id, order_id, menu_item_id, product_name_snapshot, unit_price_snapshot, quantity, notes, line_subtotal_amount, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    buildOrderItemId(),
    targetOrderId,
    line.menu_item_id,
    line.product_name_snapshot,
    line.unit_price_snapshot,
    safeQuantity,
    line.notes ?? null,
    roundMoney(line.unit_price_snapshot * safeQuantity),
    nowIso(),
    nowIso(),
  );
}

function moveOrderItemQuantity(sourceLine, nextSourceQuantity) {
  if (nextSourceQuantity <= 0) {
    db.prepare('DELETE FROM pos_order_items WHERE id = ?').run(sourceLine.id);
    return;
  }

  db.prepare('UPDATE pos_order_items SET quantity = ?, line_subtotal_amount = ?, updated_at = ? WHERE id = ?').run(
    nextSourceQuantity,
    roundMoney(sourceLine.unit_price_snapshot * nextSourceQuantity),
    nowIso(),
    sourceLine.id,
  );
}

function resolveWaiterScopedTables(session, query = {}) {
  const targetWaiterId = String(query?.waiterId ?? '').trim();
  const targetWaiter = targetWaiterId ? getUserById(targetWaiterId)?.name ?? null : null;
  const locationType = String(query?.locationType ?? '').trim();
  const status = String(query?.status ?? '').trim();
  const ownName = session?.user?.name ?? null;

  let tables = getTableRows().map(mapTable);

  if (status) {
    tables = tables.filter((table) => table.status === status);
  }

  if (locationType) {
    tables = tables.filter((table) => table.locationType === locationType);
  }

  if (targetWaiter) {
    tables = tables.filter((table) => table.waiter === targetWaiter);
  } else if (session?.user?.actor === 'mesero' && ownName) {
    tables = tables.filter((table) => (
      table.waiter === ownName
      || table.status === 'available'
      || table.status === 'reserved'
    ));
  }

  return tables.map((table) => ({
    ...table,
    activeAlerts: getTableServiceAlerts(table.id),
    kitchenSummary: buildKitchenSummary(table.orderId ? getOrderById(table.orderId) : null),
  }));
}

function recalculateOrder(orderId) {
  const order = db.prepare('SELECT guests, flat_fee, vat_rate, serving_fee_rate, discount_type, discount_value FROM pos_orders WHERE id = ?').get(orderId);
  const subtotal = roundMoney(db.prepare('SELECT COALESCE(SUM(line_subtotal_amount), 0) as subtotal FROM pos_order_items WHERE order_id = ?').get(orderId).subtotal);
  const discountAmount = order.discount_type === 'fixed'
    ? roundMoney(Math.min(subtotal, order.discount_value))
    : roundMoney(subtotal * order.discount_value);
  const discountedSubtotal = Math.max(0, roundMoney(subtotal - discountAmount));
  const vat = roundMoney(discountedSubtotal * order.vat_rate);
  const serving = roundMoney(discountedSubtotal * order.serving_fee_rate);
  const flatTotal = roundMoney(order.flat_fee * order.guests);
  const total = roundMoney(discountedSubtotal + vat + serving + flatTotal);
  db.prepare(`
    UPDATE pos_orders
    SET subtotal_amount = ?, discount_amount = ?, vat_amount = ?, serving_amount = ?, flat_total_amount = ?, total_amount = ?, updated_at = ?
    WHERE id = ?
  `).run(subtotal, discountAmount, vat, serving, flatTotal, total, nowIso(), orderId);
}

function appendOrderStatusHistory(orderId, fromStatus, toStatus, changedBy, source, note) {
  insertOrderStatusHistory.run(buildOrderStatusEventId(), orderId, fromStatus ?? null, toStatus, changedBy ?? null, source, note ?? null, nowIso());
}

function normalizePersistedTableNames() {
  const rows = db.prepare('SELECT id, number, name, location_type, sort_order FROM dining_tables ORDER BY number ASC').all();
  const update = db.prepare('UPDATE dining_tables SET name = ?, location_type = ?, sort_order = ?, updated_at = ? WHERE id = ?');
  const timestamp = nowIso();
  const transaction = db.transaction((items) => {
    for (const [index, item] of items.entries()) {
      const nextLocationType = item.location_type || (String(item.id).startsWith('b') ? 'barra' : 'mesa');
      const nextSortOrder = Number.isFinite(item.sort_order) ? item.sort_order : index;
      const shouldNormalizeName = !item.name || /^Mesa\s\d{2}$|^Barra\s\d{2}$|^Terraza\s\d{2}$|^Sal[oó]n\s\d{2}$/i.test(item.name);
      const nextName = shouldNormalizeName ? buildDefaultTableName(nextLocationType, item.number) : item.name;
      update.run(nextName, nextLocationType, nextSortOrder, timestamp, item.id);
    }
  });
  transaction(rows);
}

function normalizePersistedCatalogPrices() {
  const updateMenuItem = db.prepare('UPDATE menu_items SET price = ?, original_price = ? WHERE id = ?');
  const menuRows = db.prepare('SELECT id, price, original_price FROM menu_items').all();
  for (const row of menuRows) {
    const nextPrice = row.price < 1000 ? Math.round(row.price * 1000) : Math.round(row.price);
    const nextOriginalPrice = row.original_price == null
      ? null
      : row.original_price < 1000
        ? Math.round(row.original_price * 1000)
        : Math.round(row.original_price);
    updateMenuItem.run(nextPrice, nextOriginalPrice, row.id);
  }

  const updateOrder = db.prepare('UPDATE pos_orders SET flat_fee = ? WHERE id = ?');
  const orderRows = db.prepare('SELECT id, flat_fee FROM pos_orders').all();
  for (const row of orderRows) {
    const nextFlatFee = row.flat_fee < 1000 ? Math.round(row.flat_fee * 1000) : Math.round(row.flat_fee);
    updateOrder.run(nextFlatFee, row.id);
  }

  const updateLine = db.prepare('UPDATE pos_order_items SET unit_price_snapshot = ?, line_subtotal_amount = ? WHERE id = ?');
  const lineRows = db.prepare('SELECT id, unit_price_snapshot, quantity FROM pos_order_items').all();
  for (const row of lineRows) {
    const nextUnitPrice = row.unit_price_snapshot < 1000 ? Math.round(row.unit_price_snapshot * 1000) : Math.round(row.unit_price_snapshot);
    updateLine.run(nextUnitPrice, nextUnitPrice * row.quantity, row.id);
  }
}

function normalizePersistedOrderTotals() {
  const rows = db.prepare('SELECT id FROM pos_orders').all();
  for (const row of rows) {
    recalculateOrder(row.id);
  }
}

const resetOperationsData = db.transaction(() => {
  db.prepare('DELETE FROM pos_order_status_history').run();
  db.prepare('DELETE FROM pos_order_items').run();
  db.prepare('DELETE FROM pos_orders').run();
  db.prepare('DELETE FROM dining_tables').run();

  for (const table of seedTables) {
    const timestamp = nowIso();
    insertTable.run(table.id, table.number, table.name ?? null, table.locationType ?? 'mesa', table.sortOrder ?? table.number - 1, table.seats, table.status, table.waiter, table.activeOrderId, table.reservedFor, table.reservedAt, timestamp, timestamp);
  }

  for (const order of seedOrders) {
    const createdAt = order.openedAt;
    insertOrder.run(
      order.id,
      order.number,
      order.tableId,
      order.tab === 'new' ? 2 : 1,
      order.tab === 'new' ? 'Cuenta 2' : 'Cuenta 1',
      order.waiter,
      order.guests,
      order.notes,
      order.status,
      order.status === 'served' ? 'payable' : 'in_progress',
      null,
      'percent',
      0,
      0,
      order.flatFee,
      order.vatRate,
      order.servingFeeRate,
      0,
      0,
      0,
      0,
      0,
      order.openedAt,
      null,
      null,
      createdAt,
      createdAt,
    );

    for (const item of order.items) {
      insertOrderItem.run(
        item.id,
        order.id,
        item.menuItemId,
        item.productName,
        item.unitPrice,
        item.quantity,
        item.notes,
        item.unitPrice * item.quantity,
        createdAt,
        createdAt,
      );
    }

    recalculateOrder(order.id);
    appendOrderStatusHistory(order.id, null, order.status, order.waiter, 'seed', 'Carga inicial de pedidos');
  }
});

function getCatalog() {
  const categories = db.prepare('SELECT id, label, emoji, sort_order FROM categories ORDER BY sort_order ASC, label ASC').all().map(mapCategory);
  const menuItems = db.prepare('SELECT id, name, description, category_id, price, original_price, image, tags_json, popular, sort_order FROM menu_items ORDER BY sort_order ASC, name ASC').all().map(mapMenuItem);
  return {
    categories,
    menuItems,
    storage: {
      databasePath,
    },
  };
}

const resetCatalogData = db.transaction(() => {
  db.prepare('DELETE FROM menu_items').run();
  db.prepare('DELETE FROM categories').run();

  for (const category of seedCategories) {
    insertCategory.run(category.id, category.label, category.emoji, category.sortOrder);
  }

  for (const item of seedMenuItems) {
    insertItem.run(
      item.id,
      item.name,
      item.description,
      item.category,
      item.price,
      item.originalPrice ?? null,
      item.image,
      JSON.stringify(item.tags ?? []),
      item.popular ? 1 : 0,
      item.sortOrder,
    );
  }
});

if (countCategories.get().total === 0) {
  resetCatalogData();
}

if (countTables.get().total === 0) {
  resetOperationsData();
}

normalizePersistedTableNames();
normalizePersistedCatalogPrices();
normalizePersistedOrderTotals();

function validateCategoryExists(categoryId) {
  const category = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!category) {
    const error = new Error('La categoría seleccionada no existe en SQLite.');
    error.statusCode = 400;
    throw error;
  }
}

function validateCompleteReorder(tableName, orderedIds) {
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    const error = new Error('Debes enviar un orden completo para reordenar.');
    error.statusCode = 400;
    throw error;
  }

  const rows = db.prepare(`SELECT id FROM ${tableName} ORDER BY sort_order ASC`).all();
  const currentIds = rows.map((row) => row.id);
  const sameLength = currentIds.length === orderedIds.length;
  const sameMembers = sameLength && currentIds.every((id) => orderedIds.includes(id));

  if (!sameMembers) {
    const error = new Error('El orden recibido no coincide con el catálogo actual.');
    error.statusCode = 400;
    throw error;
  }
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '20mb' }));

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientMeta = {
    response: res,
    client: normalizeEventClient(req.query?.client),
    actor: normalizeEventActor(req.query?.actor),
    terminalId: String(req.query?.terminalId ?? '').trim() || null,
  };

  res.write(`event: operations-updated\ndata: ${JSON.stringify(createOperationsEvent('connected', { client: clientMeta.client, actor: clientMeta.actor, terminalId: clientMeta.terminalId }))}\n\n`);
  operationsEventClients.add(clientMeta);

  req.on('close', () => {
    operationsEventClients.delete(clientMeta);
  });
});

app.get('/api/catalog', (_req, res) => {
  res.json(getCatalog());
});

app.get('/api/waiter/catalog', requireActivation, requireOperationalSession, requireAllowedActors(['administrador', 'mesero', 'cajero']), (_req, res) => {
  return res.json(getCatalog());
});

app.get('/api/waiter/tables', requireActivation, requireOperationalSession, requireAllowedActors(['administrador', 'mesero', 'cajero']), (req, res) => {
  return res.json({ tables: resolveWaiterScopedTables(req.posSession, req.query), storage: { databasePath } });
});

app.get('/api/waiter/tables/:tableId', requireActivation, requireOperationalSession, requireAllowedActors(['administrador', 'mesero', 'cajero']), (req, res) => {
  const table = getTableRows().find((row) => row.id === req.params.tableId);
  if (!table) {
    return res.status(404).json({ message: 'La mesa solicitada no existe.' });
  }

  const mappedTable = mapTable(table);
  const activeOrder = mappedTable.orderId ? getOrderById(mappedTable.orderId) : null;
  return res.json({
    table: mappedTable,
    activeOrder,
    accounts: getAccountsForTable(mappedTable.id),
    kitchenSummary: buildKitchenSummary(activeOrder),
    serviceAlerts: getTableServiceAlerts(mappedTable.id),
    storage: { databasePath },
  });
});

app.post('/api/waiter/tables/:tableId/open', requireActivation, requirePermission('table.open'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.tableId);
  if (!table) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe.' });
  }

  if (table.active_order_id) {
    return res.json({ message: 'La mesa ya tiene un pedido activo.', table: mapTable(getTableRows().find((row) => row.id === table.id)), order: getOrderById(table.active_order_id), storage: { databasePath } });
  }

  const order = createOrderForTable(table, {
    waiter: req.posSession.user.name,
    guests: req.body?.guests,
    notes: String(req.body?.notes ?? '').trim() || null,
    source: 'waiter-apk',
  });

  notifyOperationsUpdated('order-opened', { actor: req.posSession.user.actor, tableId: table.id, orderId: order.id });
  return res.status(201).json({ message: 'Mesa abierta desde el cliente de mesero.', table: mapTable(getTableRows().find((row) => row.id === table.id)), order, storage: { databasePath } });
});

app.patch('/api/waiter/tables/:tableId/transfer', requireActivation, requirePermission('table.update'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.tableId);
  if (!table) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe.' });
  }

  const access = ensureWaiterCanOperateTable(req.posSession, table);
  if (!access.ok) {
    return res.status(access.statusCode).json({ message: access.message });
  }

  if (!table.active_order_id) {
    return res.status(409).json({ message: 'Solo puedes transferir mesas que tengan un pedido activo y estén siendo atendidas.' });
  }

  if (table.status !== 'occupied' && table.status !== 'reserved') {
    return res.status(409).json({ message: 'La mesa debe estar ocupada o reservada para poder transferirse entre meseros.' });
  }

  const targetWaiterId = String(req.body?.targetWaiterId ?? '').trim();
  if (!targetWaiterId) {
    return res.status(400).json({ message: 'Debes seleccionar el mesero destino para transferir la mesa.' });
  }

  const targetWaiter = getUserById(targetWaiterId);
  if (!targetWaiter) {
    return res.status(404).json({ message: 'El mesero destino no existe en el sistema local.' });
  }

  if (targetWaiter.status !== 'active') {
    return res.status(409).json({ message: 'El mesero destino está bloqueado o inactivo.' });
  }

  if (targetWaiter.actor !== 'mesero') {
    return res.status(409).json({ message: 'La transferencia solo puede hacerse hacia usuarios con rol operativo de mesero.' });
  }

  if (targetWaiter.id === req.posSession.user.id) {
    return res.status(409).json({ message: 'La mesa ya está asignada al mesero actual.' });
  }

  db.prepare('UPDATE dining_tables SET waiter = ?, updated_at = ? WHERE id = ?').run(targetWaiter.name, nowIso(), table.id);
  if (table.active_order_id) {
    db.prepare('UPDATE pos_orders SET waiter = ?, updated_at = ? WHERE id = ?').run(targetWaiter.name, nowIso(), table.active_order_id);
  }

  notifyOperationsUpdated('table-transferred', { actor: req.posSession.user.actor, tableId: table.id, orderId: table.active_order_id ?? null });
  return res.json({ message: 'Mesa transferida correctamente al nuevo mesero.', table: mapTable(getTableRows().find((row) => row.id === table.id)), order: table.active_order_id ? getOrderById(table.active_order_id) : null, storage: { databasePath } });
});

app.patch('/api/waiter/tables/:tableId/status', requireActivation, requirePermission('table.status'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.tableId);
  if (!table) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe.' });
  }

  const nextStatus = String(req.body?.status ?? '');
  if (!['available', 'occupied', 'reserved', 'cleaning'].includes(nextStatus)) {
    return res.status(400).json({ message: 'El estado de mesa solicitado no es válido.' });
  }

  if (nextStatus === 'available' && table.active_order_id) {
    return res.status(409).json({ message: 'No puedes marcar una mesa como disponible mientras tenga un pedido activo.' });
  }

  if (nextStatus === 'cleaning' && table.active_order_id) {
    return res.status(409).json({ message: 'No puedes pasar la mesa a limpieza mientras exista un pedido activo.' });
  }

  db.prepare('UPDATE dining_tables SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, nowIso(), table.id);
  notifyOperationsUpdated('table-status-updated', { actor: req.posSession.user.actor, tableId: table.id, orderId: table.active_order_id ?? null });
  return res.json({ message: 'Estado de mesa actualizado desde el cliente de mesero.', table: mapTable(getTableRows().find((row) => row.id === table.id)), order: table.active_order_id ? getOrderById(table.active_order_id) : null, storage: { databasePath } });
});

app.get('/api/waiter/orders/active', requireActivation, requireOperationalSession, requireAllowedActors(['administrador', 'mesero', 'cajero']), (req, res) => {
  let orders = getActiveOrdersPayload().orders;
  if (req.posSession.user.actor === 'mesero') {
    orders = orders.filter((order) => order.waiter === req.posSession.user.name);
  }
  return res.json({ orders, storage: { databasePath } });
});

app.get('/api/waiter/orders/:orderId', requireActivation, requireOperationalSession, requireAllowedActors(['administrador', 'mesero', 'cajero']), (req, res) => {
  const order = getOrderById(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: 'El pedido solicitado no existe.' });
  }

  return res.json({
    order,
    accounts: order.tableId ? getAccountsForTable(order.tableId) : [order],
    kitchenTimeline: getOrderTimeline(order.id),
    storage: { databasePath },
  });
});

app.post('/api/waiter/tables/:tableId/orders', requireActivation, requirePermission('order.create'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.tableId);
  if (!table) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe.' });
  }

  const existingOrder = table.active_order_id ? getOrderById(table.active_order_id) : null;
  const order = existingOrder ?? createOrderForTable(table, {
    waiter: req.posSession.user.name,
    guests: req.body?.guests,
    notes: String(req.body?.notes ?? '').trim() || null,
    source: 'waiter-apk',
  });

  try {
    addItemsToOrder(order.id, req.body?.items);
  } catch (error) {
    return res.status(error?.statusCode ?? 500).json({ message: error?.message ?? 'No se pudieron agregar las líneas iniciales del pedido.' });
  }

  notifyOperationsUpdated(existingOrder ? 'order-item-added' : 'order-opened', { actor: req.posSession.user.actor, tableId: table.id, orderId: order.id });
  return res.status(existingOrder ? 200 : 201).json({ message: existingOrder ? 'Pedido existente actualizado para la mesa.' : 'Pedido creado correctamente para la mesa.', table: mapTable(getTableRows().find((row) => row.id === table.id)), order: getOrderById(order.id), storage: { databasePath } });
});

app.post('/api/waiter/orders/:orderId/items', requireActivation, requirePermission('order.edit'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  try {
    addItemsToOrder(order.id, [{ menuItemId: req.body?.menuItemId, quantity: req.body?.quantity, notes: req.body?.notes }]);
  } catch (error) {
    return res.status(error?.statusCode ?? 500).json({ message: error?.message ?? 'No se pudo agregar el producto al pedido.' });
  }

  notifyOperationsUpdated('order-item-added', { actor: req.posSession.user.actor, orderId: order.id });
  return res.status(201).json({ message: 'Producto agregado al pedido desde el cliente de mesero.', order: getOrderById(order.id) });
});

app.patch('/api/waiter/orders/:orderId/items/:itemId', requireActivation, requirePermission('order.edit'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const order = db.prepare('SELECT id FROM pos_orders WHERE id = ?').get(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  const line = db.prepare('SELECT * FROM pos_order_items WHERE id = ? AND order_id = ?').get(req.params.itemId, req.params.orderId);
  if (!line) {
    return res.status(404).json({ message: 'La línea del pedido ya no existe.' });
  }

  const quantity = Number.parseInt(String(req.body?.quantity ?? line.quantity), 10);
  if (!Number.isFinite(quantity) || quantity < 1) {
    return res.status(400).json({ message: 'La cantidad debe ser mayor o igual a 1.' });
  }

  const notes = req.body?.notes === undefined ? line.notes : (String(req.body?.notes ?? '').trim() || null);
  db.prepare('UPDATE pos_order_items SET quantity = ?, notes = ?, line_subtotal_amount = ?, updated_at = ? WHERE id = ?').run(quantity, notes, roundMoney(line.unit_price_snapshot * quantity), nowIso(), line.id);
  recalculateOrder(req.params.orderId);
  notifyOperationsUpdated('order-item-updated', { actor: req.posSession.user.actor, orderId: req.params.orderId });
  return res.json({ message: 'Línea del pedido actualizada.', order: getOrderById(req.params.orderId) });
});

app.delete('/api/waiter/orders/:orderId/items/:itemId', requireActivation, requirePermission('order.edit'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  const deletion = db.prepare('DELETE FROM pos_order_items WHERE id = ? AND order_id = ?').run(req.params.itemId, req.params.orderId);
  if (deletion.changes === 0) {
    return res.status(404).json({ message: 'La línea del pedido ya no existe.' });
  }

  recalculateOrder(req.params.orderId);
  notifyOperationsUpdated('order-item-deleted', { actor: req.posSession.user.actor, orderId: req.params.orderId });
  return res.json({ message: 'Producto eliminado del pedido desde el cliente de mesero.', order: getOrderById(req.params.orderId) });
});

app.post('/api/waiter/orders/:orderId/send-to-kitchen', requireActivation, requirePermission('order.edit'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  appendOrderStatusHistory(order.id, order.status, order.status, req.posSession.user.name, 'waiter-apk', 'Pedido confirmado por mesero y enviado a cocina');
  notifyOperationsUpdated('order-sent-to-kitchen', { actor: req.posSession.user.actor, orderId: order.id, tableId: order.table_id ?? null });
  return res.json({ message: 'Pedido enviado a cocina para producción.', order: getOrderById(order.id), kitchenDispatch: { sentAt: nowIso(), source: 'waiter-apk' } });
});

app.get('/api/waiter/orders/:orderId/kitchen-status', requireActivation, requireOperationalSession, requireAllowedActors(['administrador', 'mesero', 'cajero']), (req, res) => {
  const order = getOrderById(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  const sharedStatus = order.status;
  const lines = order.items.map((item) => ({
    id: item.id,
    productName: item.productName,
    quantity: item.quantity,
    status: sharedStatus,
  }));

  return res.json({
    status: order.status,
    lines,
    readyCount: order.status === 'ready' ? order.items.length : 0,
    pendingCount: order.status === 'open' ? order.items.length : 0,
    preparingCount: order.status === 'preparing' ? order.items.length : 0,
    deliveredCount: order.status === 'served' ? order.items.length : 0,
  });
});

app.get('/api/waiter/orders/:orderId/accounts', requireActivation, requireOperationalSession, requireAllowedActors(['administrador', 'mesero', 'cajero']), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  return res.json({ accounts: order.table_id ? getAccountsForTable(order.table_id) : [getOrderById(order.id)] });
});

app.post('/api/waiter/orders/:orderId/accounts', requireActivation, requirePermission('order.split-account'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const sourceOrder = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.orderId);
  if (!sourceOrder) {
    return res.status(404).json({ message: 'No se encontró la cuenta base para abrir una nueva cuenta.' });
  }

  const tableAccess = sourceOrder.table_id ? db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(sourceOrder.table_id) : null;
  const access = ensureWaiterCanOperateTable(req.posSession, tableAccess);
  if (!access.ok) {
    return res.status(access.statusCode).json({ message: access.message });
  }

  if (!sourceOrder.table_id) {
    return res.status(400).json({ message: 'Solo se pueden abrir cuentas adicionales para pedidos asociados a una mesa.' });
  }

  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(sourceOrder.table_id);
  if (!table) {
    return res.status(404).json({ message: 'No se encontró la mesa asociada a la cuenta.' });
  }

  const createdAt = nowIso();
  const nextOrderNumber = (db.prepare('SELECT COALESCE(MAX(number), 122) as maxNumber FROM pos_orders').get().maxNumber ?? 122) + 1;
  const orderId = `o${nextOrderNumber}`;
  const nextAccountIndex = (db.prepare('SELECT COALESCE(MAX(account_index), 0) as maxAccountIndex FROM pos_orders WHERE table_id = ?').get(table.id).maxAccountIndex ?? 0) + 1;

  insertOrder.run(orderId, nextOrderNumber, table.id, nextAccountIndex, `Cuenta ${nextAccountIndex}`, sourceOrder.waiter, sourceOrder.guests, sourceOrder.notes, 'open', 'in_progress', null, sourceOrder.discount_type, 0, 0, sourceOrder.flat_fee, sourceOrder.vat_rate, sourceOrder.serving_fee_rate, 0, 0, 0, 0, 0, createdAt, null, null, createdAt, createdAt);
  appendOrderStatusHistory(orderId, null, 'open', sourceOrder.waiter ?? null, 'waiter-apk', 'Cuenta adicional creada por mesero');
  notifyOperationsUpdated('order-account-created', { actor: req.posSession.user.actor, orderId, tableId: table.id });
  return res.status(201).json({ message: 'Nueva cuenta creada correctamente.', order: getOrderById(orderId) });
});

app.patch('/api/waiter/orders/:orderId/accounts/:accountId/select', requireActivation, requireOperationalSession, requireAllowedActors(['administrador', 'mesero', 'cajero']), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: 'El pedido base no existe.' });
  }

  const tableAccess = order.table_id ? db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(order.table_id) : null;
  const access = ensureWaiterCanOperateTable(req.posSession, tableAccess);
  if (!access.ok && req.posSession.user.actor !== 'cajero') {
    return res.status(access.statusCode).json({ message: access.message });
  }

  const account = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.accountId);
  if (!account || account.table_id !== order.table_id) {
    return res.status(404).json({ message: 'La cuenta seleccionada no pertenece al mismo pedido de mesa.' });
  }

  if (order.table_id) {
    db.prepare('UPDATE dining_tables SET active_order_id = ?, updated_at = ? WHERE id = ?').run(account.id, nowIso(), order.table_id);
  }

  notifyOperationsUpdated('order-account-selected', { actor: req.posSession.user.actor, orderId: account.id, tableId: order.table_id ?? null });
  return res.json({ message: 'Cuenta activa seleccionada correctamente.', order: getOrderById(account.id) });
});

app.post('/api/waiter/orders/:orderId/split', requireActivation, requirePermission('order.split-account'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const baseOrder = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.orderId);
  if (!baseOrder) {
    return res.status(404).json({ message: 'La cuenta base que quieres dividir no existe.' });
  }

  if (!baseOrder.table_id) {
    return res.status(400).json({ message: 'La división avanzada solo aplica a pedidos asociados a una mesa.' });
  }

  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(baseOrder.table_id);
  const access = ensureWaiterCanOperateTable(req.posSession, table);
  if (!access.ok) {
    return res.status(access.statusCode).json({ message: access.message });
  }

  const targetAccountIdInput = String(req.body?.targetAccountId ?? '').trim();
  const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];
  if (itemsInput.length === 0) {
    return res.status(400).json({ message: 'Debes seleccionar al menos una línea o cantidad para dividir la cuenta.' });
  }

  let targetOrder = null;
  if (targetAccountIdInput) {
    targetOrder = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(targetAccountIdInput);
    if (!targetOrder || targetOrder.table_id !== baseOrder.table_id) {
      return res.status(404).json({ message: 'La cuenta destino no existe o no pertenece a la misma mesa.' });
    }
  } else {
    const createdAt = nowIso();
    const nextOrderNumber = (db.prepare('SELECT COALESCE(MAX(number), 122) as maxNumber FROM pos_orders').get().maxNumber ?? 122) + 1;
    const nextAccountIndex = (db.prepare('SELECT COALESCE(MAX(account_index), 0) as maxAccountIndex FROM pos_orders WHERE table_id = ?').get(baseOrder.table_id).maxAccountIndex ?? 0) + 1;
    const newOrderId = `o${nextOrderNumber}`;

    insertOrder.run(
      newOrderId,
      nextOrderNumber,
      baseOrder.table_id,
      nextAccountIndex,
      `Cuenta ${nextAccountIndex}`,
      baseOrder.waiter,
      baseOrder.guests,
      baseOrder.notes,
      'open',
      'in_progress',
      null,
      baseOrder.discount_type,
      0,
      0,
      baseOrder.flat_fee,
      baseOrder.vat_rate,
      baseOrder.serving_fee_rate,
      0,
      0,
      0,
      0,
      0,
      createdAt,
      null,
      null,
      createdAt,
      createdAt,
    );

    appendOrderStatusHistory(newOrderId, null, 'open', req.posSession.user.name, 'waiter-apk', 'Cuenta creada automáticamente para división avanzada');
    targetOrder = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(newOrderId);
  }

  const transaction = db.transaction(() => {
    for (const itemInput of itemsInput) {
      const sourceLineId = String(itemInput?.itemId ?? '').trim();
      const requestedQuantity = Math.max(1, Number.parseInt(String(itemInput?.quantity ?? 1), 10) || 1);
      if (!sourceLineId) {
        throw Object.assign(new Error('Hay una línea inválida dentro de la división de cuenta.'), { statusCode: 400 });
      }

      const sourceLine = db.prepare('SELECT * FROM pos_order_items WHERE id = ? AND order_id = ?').get(sourceLineId, baseOrder.id);
      if (!sourceLine) {
        throw Object.assign(new Error('Una de las líneas seleccionadas ya no existe en la cuenta origen.'), { statusCode: 404 });
      }

      if (requestedQuantity > sourceLine.quantity) {
        throw Object.assign(new Error(`No puedes mover más unidades de las disponibles para ${sourceLine.product_name_snapshot}.`), { statusCode: 409 });
      }

      cloneLineToOrder(targetOrder.id, sourceLine, requestedQuantity);
      moveOrderItemQuantity(sourceLine, sourceLine.quantity - requestedQuantity);
    }

    recalculateOrder(baseOrder.id);
    recalculateOrder(targetOrder.id);
  });

  try {
    transaction();
  } catch (error) {
    return res.status(error?.statusCode ?? 500).json({ message: error?.message ?? 'No se pudo dividir la cuenta seleccionada.' });
  }

  notifyOperationsUpdated('order-account-split', { actor: req.posSession.user.actor, orderId: targetOrder.id, tableId: baseOrder.table_id });
  return res.status(201).json({
    message: 'División avanzada de cuenta completada correctamente.',
    sourceOrder: getOrderById(baseOrder.id),
    targetOrder: getOrderById(targetOrder.id),
    accounts: getAccountsForTable(baseOrder.table_id),
  });
});

app.post('/api/waiter/orders/:orderId/request-billing', requireActivation, requireOperationalSession, requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const order = getOrderById(req.params.orderId);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  const alertId = createServiceAlert({
    tableId: order.tableId ?? null,
    orderId: order.id,
    type: 'account',
    source: 'pos',
    message: `El mesero ${req.posSession.user.name} solicita cuenta o cobro para el pedido #${order.number}.`,
  });

  return res.status(201).json({ message: 'Solicitud de cuenta enviada correctamente a caja.', serviceAlert: getServiceAlertsPayload().find((alert) => alert.id === alertId) ?? null });
});

app.get('/api/waiter/alerts', requireActivation, requireOperationalSession, requireAllowedActors(['administrador', 'mesero', 'cajero']), (req, res) => {
  const ownName = req.posSession.user.name;
  const alerts = getServiceAlertsPayload().filter((alert) => {
    if (req.posSession.user.actor !== 'mesero') {
      return true;
    }

    if (!alert.tableId) {
      return true;
    }

    const table = getTableRows().find((row) => row.id === alert.tableId);
    return !table || !table.waiter || table.waiter === ownName;
  });

  const readyOrders = getActiveOrdersPayload().orders
    .filter((order) => order.status === 'ready')
    .filter((order) => req.posSession.user.actor !== 'mesero' || order.waiter === ownName)
    .map((order) => ({
      id: `ready-${order.id}`,
      type: 'kitchen-ready',
      source: 'kitchen',
      status: 'open',
      message: `Pedido #${order.number} listo para entregar.`,
      orderId: order.id,
      tableId: order.tableId,
      tableNumber: order.tableNumber,
      createdAt: order.updatedAt,
      updatedAt: order.updatedAt,
    }));

  return res.json({ alerts: [...readyOrders, ...alerts] });
});

app.patch('/api/waiter/alerts/:alertId/read', requireActivation, requirePermission('order.edit'), requireAllowedActors(['administrador', 'mesero']), (req, res) => {
  const alert = db.prepare('SELECT id FROM service_alerts WHERE id = ?').get(req.params.alertId);
  if (!alert) {
    return res.status(404).json({ message: 'La alerta operativa ya no existe.' });
  }

  db.prepare('UPDATE service_alerts SET status = ?, updated_at = ? WHERE id = ?').run('resolved', nowIso(), req.params.alertId);
  notifyOperationsUpdated('service-alert-resolved', { actor: req.posSession.user.actor, orderId: order?.id ?? null, tableId: order?.tableId ?? null });
  return res.json({ message: 'Alerta operativa marcada como atendida.', alerts: getServiceAlertsPayload() });
});

app.get('/api/qr/tables', requireActivation, requirePermission('settings.manage'), (_req, res) => {
  return res.json(getQrTablesPayload());
});

app.patch('/api/qr/tables/:id', requireActivation, requirePermission('settings.manage'), (req, res) => {
  const qrConfig = getQrSettingsForTable(req.params.id);
  if (!qrConfig) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe para parametrización QR.' });
  }

  const current = qrConfig.settings;
  const nextDefaultMode = ['menu', 'waiter', 'account'].includes(String(req.body?.defaultMode ?? current.defaultMode)) ? String(req.body?.defaultMode ?? current.defaultMode) : current.defaultMode;
  const nextEnabled = req.body?.enabled === undefined ? current.enabled : Boolean(req.body.enabled);
  const nextAllowCallWaiter = req.body?.allowCallWaiter === undefined ? current.allowCallWaiter : Boolean(req.body.allowCallWaiter);
  const nextAllowViewAccount = req.body?.allowViewAccount === undefined ? current.allowViewAccount : Boolean(req.body.allowViewAccount);
  const nextAllowSelfOrder = req.body?.allowSelfOrder === undefined ? current.allowSelfOrder : Boolean(req.body.allowSelfOrder);
  const nextWelcomeTitle = String(req.body?.welcomeTitle ?? current.welcomeTitle).trim() || current.welcomeTitle;
  const nextWelcomeMessage = String(req.body?.welcomeMessage ?? current.welcomeMessage).trim() || current.welcomeMessage;

  db.prepare(`
    UPDATE qr_table_settings
    SET enabled = ?, default_mode = ?, allow_call_waiter = ?, allow_view_account = ?, allow_self_order = ?, welcome_title = ?, welcome_message = ?, updated_at = ?
    WHERE table_id = ?
  `).run(
    nextEnabled ? 1 : 0,
    nextDefaultMode,
    nextAllowCallWaiter ? 1 : 0,
    nextAllowViewAccount ? 1 : 0,
    nextAllowSelfOrder ? 1 : 0,
    nextWelcomeTitle,
    nextWelcomeMessage,
    nowIso(),
    req.params.id,
  );

  notifyOperationsUpdated('qr-settings-updated');
  return res.json({ message: 'Configuración QR actualizada correctamente.', ...getQrTablesPayload() });
});

app.get('/api/public/qr/tables/:id', requireActivation, (req, res) => {
  const payload = resolvePublicTablePayload(req.params.id);
  if (!payload) {
    return res.status(404).json({ message: 'La mesa del QR no existe.' });
  }

  if (!payload.settings.enabled) {
    return res.status(403).json({ message: 'El autoservicio QR está deshabilitado para esta mesa.' });
  }

  return res.json(payload);
});

app.post('/api/public/qr/tables/:id/alerts', requireActivation, (req, res) => {
  const payload = resolvePublicTablePayload(req.params.id);
  if (!payload) {
    return res.status(404).json({ message: 'La mesa del QR no existe.' });
  }

  const type = String(req.body?.type ?? 'waiter');
  if (!['waiter', 'account'].includes(type)) {
    return res.status(400).json({ message: 'La solicitud QR no es válida.' });
  }

  if (type === 'waiter' && !payload.settings.allowCallWaiter) {
    return res.status(403).json({ message: 'Esta mesa no permite solicitar atención desde QR.' });
  }

  if (type === 'account' && !payload.settings.allowViewAccount) {
    return res.status(403).json({ message: 'Esta mesa no permite solicitar cuenta desde QR.' });
  }

  const message = type === 'waiter'
    ? `Mesa ${String(payload.table.number).padStart(2, '0')} solicita atención de mesero.`
    : `Mesa ${String(payload.table.number).padStart(2, '0')} solicita revisión de cuenta o cobro.`;

  createServiceAlert({
    tableId: payload.table.id,
    orderId: payload.activeOrder?.id ?? null,
    type,
    source: 'qr',
    message,
  });

  return res.status(201).json({ message });
});

app.post('/api/public/qr/tables/:id/order', requireActivation, (req, res) => {
  const payload = resolvePublicTablePayload(req.params.id);
  if (!payload) {
    return res.status(404).json({ message: 'La mesa del QR no existe.' });
  }

  if (!payload.settings.allowSelfOrder) {
    return res.status(403).json({ message: 'Esta mesa no permite autoservicio desde QR.' });
  }

  const lines = Array.isArray(req.body?.items) ? req.body.items : [];
  if (lines.length === 0) {
    return res.status(400).json({ message: 'Debes seleccionar al menos un producto para enviar el pedido.' });
  }

  const targetTable = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.id);
  const requestedWaiter = 'Cliente QR';
  let orderId = targetTable.active_order_id;

  if (!orderId) {
    const createdAt = nowIso();
    const nextOrderNumber = (db.prepare('SELECT COALESCE(MAX(number), 122) as maxNumber FROM pos_orders').get().maxNumber ?? 122) + 1;
    orderId = `o${nextOrderNumber}`;
    const settings = getOperationalSettings();

    insertOrder.run(orderId, nextOrderNumber, targetTable.id, 1, 'Cuenta 1', requestedWaiter, 1, 'Pedido generado desde QR del cliente', 'open', 'in_progress', null, 'percent', 0, 0, settings.flatFeePerGuest, settings.vatRate, settings.servingFeeRate, 0, 0, 0, 0, 0, createdAt, null, null, createdAt, createdAt);
    recalculateOrder(orderId);
    db.prepare('UPDATE dining_tables SET status = ?, waiter = ?, active_order_id = ?, updated_at = ? WHERE id = ?').run('occupied', null, orderId, createdAt, targetTable.id);
    appendOrderStatusHistory(orderId, null, 'open', requestedWaiter, 'qr', 'Apertura de pedido desde QR');
  }

  for (const line of lines) {
    const menuItemId = String(line?.menuItemId ?? '');
    const quantity = Math.max(1, Number.parseInt(String(line?.quantity ?? 1), 10) || 1);
    const menuItem = db.prepare('SELECT id, name, price FROM menu_items WHERE id = ?').get(menuItemId);
    if (!menuItem) {
      return res.status(404).json({ message: 'Uno de los productos del pedido ya no está disponible.' });
    }

    const existingLine = db.prepare('SELECT * FROM pos_order_items WHERE order_id = ? AND menu_item_id = ?').get(orderId, menuItemId);
    if (existingLine) {
      const nextQuantity = existingLine.quantity + quantity;
      db.prepare('UPDATE pos_order_items SET quantity = ?, line_subtotal_amount = ?, updated_at = ? WHERE id = ?').run(nextQuantity, roundMoney(menuItem.price * nextQuantity), nowIso(), existingLine.id);
    } else {
      const timestamp = nowIso();
      insertOrderItem.run(buildOrderItemId(), orderId, menuItem.id, menuItem.name, menuItem.price, quantity, null, roundMoney(menuItem.price * quantity), timestamp, timestamp);
    }
  }

  recalculateOrder(orderId);
  createServiceAlert({
    tableId: payload.table.id,
    orderId,
    type: 'customer-order',
    source: 'qr',
    message: `Nuevo pedido QR en mesa ${String(payload.table.number).padStart(2, '0')} listo para cocina y seguimiento de caja.`,
  });
  notifyOperationsUpdated('customer-qr-order-created');

  return res.status(201).json({
    message: 'Pedido enviado correctamente desde el QR de la mesa.',
    order: getOrderById(orderId),
    table: mapTable(getTableRows().find((row) => row.id === req.params.id)),
    alerts: getServiceAlertsPayload(),
  });
});

app.get('/api/service-alerts', requireActivation, (_req, res) => {
  return res.json({ alerts: getServiceAlertsPayload() });
});

app.patch('/api/service-alerts/:id/resolve', requireActivation, requirePermission('order.edit'), (req, res) => {
  const alert = db.prepare('SELECT id FROM service_alerts WHERE id = ?').get(req.params.id);
  if (!alert) {
    return res.status(404).json({ message: 'La alerta operativa ya no existe.' });
  }

  db.prepare('UPDATE service_alerts SET status = ?, updated_at = ? WHERE id = ?').run('resolved', nowIso(), req.params.id);
  notifyOperationsUpdated('service-alert-resolved');
  return res.json({ message: 'Alerta operativa resuelta.', alerts: getServiceAlertsPayload() });
});

app.post('/api/activation/activate', (req, res) => {
  ensureActivationRow();
  const activationCode = String(req.body?.activationCode ?? '').trim();
  const activationRow = getActivationRow();

  if (!activationCode) {
    return res.status(400).json({ message: 'Debes ingresar el código de activación del sistema.' });
  }

  if (activationRow?.activated) {
    return res.json({ message: 'El sistema ya está activado para este nodo local.', session: null, ...getUsersPayload() });
  }

  if (!comparePin(activationCode, activationRow.activation_code_hash)) {
    return res.status(401).json({ message: 'El código de activación no es válido para este sistema.' });
  }

  const timestamp = nowIso();
  db.prepare('UPDATE app_activation SET activated = 1, activated_at = ?, updated_at = ? WHERE id = 1').run(timestamp, timestamp);
  return res.json({ message: 'Sistema activado correctamente para este restaurante.', session: null, ...getUsersPayload() });
});

app.get('/api/session', (req, res) => {
  const terminalId = resolveTerminalId(req.query?.terminalId);
  return res.json({
    session: getActiveSessionByTerminal(terminalId),
    ...getUsersPayload(),
  });
});

app.post('/api/session/login', (req, res) => {
  const activation = getActivationStatus();
  if (!activation.activated) {
    return res.status(403).json({ message: 'Debes activar el sistema antes de iniciar sesión local.' });
  }

  const terminalId = resolveTerminalId(req.body?.terminalId);
  const userId = String(req.body?.userId ?? '').trim();
  const pin = String(req.body?.pin ?? '').trim();

  if (!userId || !pin) {
    return res.status(400).json({ message: 'Debes seleccionar un usuario local e ingresar su PIN operativo.' });
  }

  const user = db.prepare('SELECT * FROM app_users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(404).json({ message: 'El usuario local seleccionado no existe.' });
  }

  if (user.status !== 'active') {
    return res.status(403).json({ message: 'El usuario local está bloqueado y no puede iniciar sesión.' });
  }

  if (!comparePin(pin, user.pin_hash)) {
    return res.status(401).json({ message: 'El PIN operativo es inválido para el usuario seleccionado.' });
  }

  endActiveSessionByTerminal(terminalId);

  const timestamp = nowIso();
  insertAppSession.run(buildSessionId(), terminalId, user.id, timestamp, timestamp, null);

  return res.status(201).json({
    message: 'Sesión local iniciada correctamente.',
    session: getActiveSessionByTerminal(terminalId),
    ...getUsersPayload(),
  });
});

app.post('/api/session/logout', (req, res) => {
  const terminalId = resolveTerminalId(req.body?.terminalId);
  endActiveSessionByTerminal(terminalId);
  return res.json({
    message: 'Sesión local cerrada correctamente.',
    session: null,
    ...getUsersPayload(),
  });
});

app.post('/api/roles', requireActivation, requirePermission('staff.manage'), (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const actor = String(req.body?.actor ?? '').trim();
  const permissions = Array.isArray(req.body?.permissions) ? req.body.permissions.filter((value) => typeof value === 'string') : [];

  if (!name) {
    return res.status(400).json({ message: 'El nombre del rol es obligatorio.' });
  }

  if (!Object.keys(ROLE_PERMISSION_MATRIX).includes(actor)) {
    return res.status(400).json({ message: 'El actor operativo seleccionado no es válido.' });
  }

  const duplicate = db.prepare('SELECT id FROM app_roles WHERE lower(name) = lower(?)').get(name);
  if (duplicate) {
    return res.status(409).json({ message: 'Ya existe un rol con ese nombre.' });
  }

  const roleId = slugify(name) || `rol-${Date.now()}`;
  const timestamp = nowIso();
  insertAppRole.run(roleId, name, actor, JSON.stringify(permissions), 0, timestamp, timestamp);
  return res.status(201).json({ message: 'Rol operativo creado correctamente.', session: req.posSession ?? null, ...getUsersPayload() });
});

app.post('/api/users', requireActivation, requirePermission('staff.manage'), (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const roleId = String(req.body?.roleId ?? '').trim();
  const pin = String(req.body?.pin ?? '').trim();
  const shiftLabel = String(req.body?.shiftLabel ?? '').trim() || null;

  if (!name || !email || !roleId || !pin) {
    return res.status(400).json({ message: 'Nombre, correo, rol y PIN son obligatorios para crear personal.' });
  }

  const role = db.prepare('SELECT id FROM app_roles WHERE id = ?').get(roleId);
  if (!role) {
    return res.status(404).json({ message: 'El rol seleccionado no existe.' });
  }

  const duplicate = db.prepare('SELECT id FROM app_users WHERE lower(email) = lower(?)').get(email);
  if (duplicate) {
    return res.status(409).json({ message: 'Ya existe un usuario con ese correo local.' });
  }

  const userId = `usr-${slugify(name) || Date.now()}`;
  const timestamp = nowIso();
  insertAppUser.run(userId, name, email, roleId, 'active', hashPin(pin), shiftLabel, timestamp, timestamp);
  return res.status(201).json({ message: 'Usuario operativo creado correctamente.', session: req.posSession ?? null, ...getUsersPayload() });
});

app.patch('/api/users/:id', requireActivation, requirePermission('staff.manage'), (req, res) => {
  const user = db.prepare('SELECT * FROM app_users WHERE id = ?').get(req.params.id);
  if (!user) {
    return res.status(404).json({ message: 'El usuario operativo que intentas editar no existe.' });
  }

  const name = String(req.body?.name ?? user.name).trim();
  const email = String(req.body?.email ?? user.email).trim().toLowerCase();
  const roleId = String(req.body?.roleId ?? user.role_id).trim();
  const status = String(req.body?.status ?? user.status).trim();
  const pin = String(req.body?.pin ?? '').trim();
  const shiftLabel = req.body?.shiftLabel === undefined ? user.shift_label : (String(req.body?.shiftLabel ?? '').trim() || null);

  if (!name || !email || !roleId) {
    return res.status(400).json({ message: 'Nombre, correo y rol son obligatorios para actualizar el personal.' });
  }

  if (!['active', 'blocked'].includes(status)) {
    return res.status(400).json({ message: 'El estado del usuario debe ser activo o bloqueado.' });
  }

  const role = db.prepare('SELECT id FROM app_roles WHERE id = ?').get(roleId);
  if (!role) {
    return res.status(404).json({ message: 'El rol seleccionado no existe.' });
  }

  const duplicate = db.prepare('SELECT id FROM app_users WHERE id != ? AND lower(email) = lower(?)').get(req.params.id, email);
  if (duplicate) {
    return res.status(409).json({ message: 'Ya existe otro usuario con ese correo local.' });
  }

  db.prepare(`
    UPDATE app_users
    SET name = ?, email = ?, role_id = ?, status = ?, pin_hash = ?, shift_label = ?, updated_at = ?
    WHERE id = ?
  `).run(name, email, roleId, status, pin ? hashPin(pin) : user.pin_hash, shiftLabel, nowIso(), user.id);

  return res.json({ message: 'Usuario operativo actualizado correctamente.', session: req.posSession ?? null, ...getUsersPayload() });
});

app.get('/api/settings', (_req, res) => {
  res.json(getOperationalSettings());
});

app.get('/api/design-theme', (_req, res) => {
  res.json(getDesignThemeSettings());
});

app.patch('/api/settings', (req, res) => {
  const nextRestaurantName = String(req.body?.restaurantName ?? DEFAULT_OPERATIONAL_SETTINGS.restaurantName).trim() || DEFAULT_OPERATIONAL_SETTINGS.restaurantName;
  const nextCurrencyCode = String(req.body?.currencyCode ?? DEFAULT_OPERATIONAL_SETTINGS.currencyCode).trim().toUpperCase() || DEFAULT_OPERATIONAL_SETTINGS.currencyCode;
  const vatRate = Number(req.body?.vatRate ?? DEFAULT_OPERATIONAL_SETTINGS.vatRate);
  const servingFeeRate = Number(req.body?.servingFeeRate ?? DEFAULT_OPERATIONAL_SETTINGS.servingFeeRate);
  const flatFeePerGuest = roundMoney(Number(req.body?.flatFeePerGuest ?? DEFAULT_OPERATIONAL_SETTINGS.flatFeePerGuest));
  const autoCloseAccounts = Boolean(req.body?.autoCloseAccounts);
  const printReceipts = Boolean(req.body?.printReceipts ?? DEFAULT_OPERATIONAL_SETTINGS.printReceipts);

  if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 1) {
    return res.status(400).json({ message: 'La tasa de IVA debe estar entre 0 y 100%.' });
  }

  if (!Number.isFinite(servingFeeRate) || servingFeeRate < 0 || servingFeeRate > 1) {
    return res.status(400).json({ message: 'El cargo por servicio debe estar entre 0 y 100%.' });
  }

  if (!Number.isFinite(flatFeePerGuest) || flatFeePerGuest < 0) {
    return res.status(400).json({ message: 'El cobro fijo por comensal debe ser un valor positivo o cero.' });
  }

  db.prepare(`
    UPDATE operational_settings
    SET restaurant_name = ?, currency_code = ?, vat_rate = ?, serving_fee_rate = ?, flat_fee_per_guest = ?, auto_close_accounts = ?, print_receipts = ?, updated_at = ?
    WHERE id = 1
  `).run(
    nextRestaurantName,
    nextCurrencyCode,
    vatRate,
    servingFeeRate,
    flatFeePerGuest,
    autoCloseAccounts ? 1 : 0,
    printReceipts ? 1 : 0,
    nowIso(),
  );

  notifyOperationsUpdated('settings-updated');
  return res.json(getOperationalSettings());
});

app.patch('/api/design-theme', (req, res) => {
  const mode = req.body?.mode === 'dark' ? 'dark' : 'light';
  const current = getDesignThemeSettings();
  const nextLight = safeParseThemeVars(JSON.stringify(req.body?.light ?? current.light), DEFAULT_DESIGN_THEME.light);
  const nextDark = safeParseThemeVars(JSON.stringify(req.body?.dark ?? current.dark), DEFAULT_DESIGN_THEME.dark);

  db.prepare(`
    UPDATE design_theme_settings
    SET active_mode = ?, light_vars_json = ?, dark_vars_json = ?, updated_at = ?
    WHERE id = 1
  `).run(
    mode,
    JSON.stringify(nextLight),
    JSON.stringify(nextDark),
    nowIso(),
  );

  notifyOperationsUpdated('design-theme-updated');
  return res.json(getDesignThemeSettings());
});

app.post('/api/catalog/reset', (_req, res) => {
  resetCatalogData();
  res.json({ message: 'Se restauró el catálogo base en SQLite.', ...getCatalog() });
});

app.post('/api/categories', (req, res) => {
  const label = String(req.body?.label ?? '').trim();
  const emoji = String(req.body?.emoji ?? '').trim() || '🍽️';

  if (!label) {
    return res.status(400).json({ message: 'El nombre de la categoría es obligatorio.' });
  }

  const id = slugify(label);
  if (!id) {
    return res.status(400).json({ message: 'La categoría no tiene un identificador válido.' });
  }

  const duplicate = db.prepare('SELECT id FROM categories WHERE id = ? OR lower(label) = lower(?)').get(id, label);
  if (duplicate) {
    return res.status(409).json({ message: 'Ya existe una categoría con ese nombre.' });
  }

  const nextSortOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), -1) as maxSortOrder FROM categories').get().maxSortOrder ?? -1) + 1;
  insertCategory.run(id, label, emoji, nextSortOrder);
  return res.json({ message: 'Categoría agregada correctamente.', ...getCatalog() });
});

app.put('/api/categories/:id', (req, res) => {
  const id = req.params.id;
  const label = String(req.body?.label ?? '').trim();
  const emoji = String(req.body?.emoji ?? '').trim() || '🍽️';

  if (!label) {
    return res.status(400).json({ message: 'El nombre de la categoría es obligatorio.' });
  }

  const existing = db.prepare('SELECT id FROM categories WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ message: 'La categoría que intentas editar no existe.' });
  }

  const duplicate = db.prepare('SELECT id FROM categories WHERE id != ? AND lower(label) = lower(?)').get(id, label);
  if (duplicate) {
    return res.status(409).json({ message: 'Ya existe otra categoría con ese nombre.' });
  }

  db.prepare('UPDATE categories SET label = ?, emoji = ? WHERE id = ?').run(label, emoji, id);
  return res.json({ message: 'Categoría actualizada correctamente.', ...getCatalog() });
});

app.delete('/api/categories/:id', (req, res) => {
  const id = req.params.id;
  const totalCategories = countCategories.get().total;
  if (totalCategories <= 1) {
    return res.status(400).json({ message: 'Debe existir al menos una categoría.' });
  }

  const linkedItems = db.prepare('SELECT COUNT(*) as total FROM menu_items WHERE category_id = ?').get(id).total;
  if (linkedItems > 0) {
    return res.status(409).json({ message: 'No puedes eliminar una categoría con platos asignados.' });
  }

  const deletion = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  if (deletion.changes === 0) {
    return res.status(404).json({ message: 'La categoría que intentas eliminar no existe.' });
  }

  return res.json({ message: 'Categoría eliminada.', ...getCatalog() });
});

app.post('/api/categories/reorder', (req, res) => {
  const orderedIds = req.body?.orderedIds;
  validateCompleteReorder('categories', orderedIds);

  const transaction = db.transaction((ids) => {
    const update = db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?');
    ids.forEach((id, index) => update.run(index, id));
  });
  transaction(orderedIds);

  return res.json({ message: 'Orden de categorías actualizado.', ...getCatalog() });
});

app.post('/api/items', (req, res) => {
  const item = req.body ?? {};

  if (!String(item.name ?? '').trim()) {
    return res.status(400).json({ message: 'El nombre del plato es obligatorio.' });
  }
  if (!String(item.description ?? '').trim()) {
    return res.status(400).json({ message: 'La descripción del plato es obligatoria.' });
  }

  validateCategoryExists(String(item.category ?? ''));

  const existing = db.prepare('SELECT id FROM menu_items WHERE id = ?').get(String(item.id));
  if (existing) {
    return res.status(409).json({ message: 'Ya existe un plato con ese identificador.' });
  }

  const nextSortOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), -1) as maxSortOrder FROM menu_items').get().maxSortOrder ?? -1) + 1;
  insertItem.run(
    String(item.id),
    String(item.name).trim(),
    String(item.description).trim(),
    String(item.category),
    Number(item.price),
    item.originalPrice ?? null,
    String(item.image ?? ''),
    JSON.stringify(Array.isArray(item.tags) ? item.tags : []),
    item.popular ? 1 : 0,
    nextSortOrder,
  );

  return res.json({ message: 'Plato agregado al menú SQLite.', ...getCatalog() });
});

app.put('/api/items/:id', (req, res) => {
  const id = req.params.id;
  const item = req.body ?? {};
  const existing = db.prepare('SELECT id, sort_order FROM menu_items WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ message: 'El plato que intentas editar no existe.' });
  }

  validateCategoryExists(String(item.category ?? ''));

  db.prepare(`
    UPDATE menu_items
    SET name = ?, description = ?, category_id = ?, price = ?, original_price = ?, image = ?, tags_json = ?, popular = ?, sort_order = ?
    WHERE id = ?
  `).run(
    String(item.name ?? '').trim(),
    String(item.description ?? '').trim(),
    String(item.category),
    Number(item.price),
    item.originalPrice ?? null,
    String(item.image ?? ''),
    JSON.stringify(Array.isArray(item.tags) ? item.tags : []),
    item.popular ? 1 : 0,
    existing.sort_order,
    id,
  );

  return res.json({ message: 'Plato actualizado correctamente en SQLite.', ...getCatalog() });
});

app.delete('/api/items/:id', (req, res) => {
  const deletion = db.prepare('DELETE FROM menu_items WHERE id = ?').run(req.params.id);
  if (deletion.changes === 0) {
    return res.status(404).json({ message: 'El plato que intentas eliminar no existe.' });
  }

  return res.json({ message: 'Plato eliminado del catálogo SQLite.', ...getCatalog() });
});

app.post('/api/items/reorder', (req, res) => {
  const orderedIds = req.body?.orderedIds;
  validateCompleteReorder('menu_items', orderedIds);

  const transaction = db.transaction((ids) => {
    const update = db.prepare('UPDATE menu_items SET sort_order = ? WHERE id = ?');
    ids.forEach((id, index) => update.run(index, id));
  });
  transaction(orderedIds);

  return res.json({ message: 'Orden del catálogo actualizado.', ...getCatalog() });
});

app.get('/api/tables', (_req, res) => {
  res.json(getTablesPayload());
});

app.post('/api/tables', (req, res) => {
  const nextNumber = (db.prepare('SELECT COALESCE(MAX(number), 0) as maxNumber FROM dining_tables').get().maxNumber ?? 0) + 1;
  const nextSortOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), -1) as maxSortOrder FROM dining_tables').get().maxSortOrder ?? -1) + 1;
  const seats = Number.parseInt(String(req.body?.seats ?? 4), 10);
  const locationType = ['mesa', 'barra', 'terraza', 'salon'].includes(String(req.body?.locationType ?? 'mesa')) ? String(req.body?.locationType ?? 'mesa') : 'mesa';
  const name = String(req.body?.name ?? '').trim() || buildDefaultTableName(locationType, nextNumber);

  if (!Number.isFinite(seats) || seats < 1) {
    return res.status(400).json({ message: 'La capacidad de la mesa debe ser mayor o igual a 1.' });
  }

  const timestamp = nowIso();
  const tableId = buildTableId(nextNumber);
  insertTable.run(tableId, nextNumber, name, locationType, nextSortOrder, seats, 'available', null, null, null, null, timestamp, timestamp);
  const mappedTable = mapTable(getTableRows().find((row) => row.id === tableId));
  notifyOperationsUpdated('table-created');
  return res.json({ message: 'Mesa creada correctamente.', table: mappedTable, storage: { databasePath } });
});

app.post('/api/tables/reorder', (req, res) => {
  const orderedIds = req.body?.orderedIds;
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ message: 'Debes enviar el orden completo de las mesas.' });
  }

  const currentIds = db.prepare('SELECT id FROM dining_tables ORDER BY sort_order ASC, number ASC').all().map((row) => row.id);
  const sameLength = currentIds.length === orderedIds.length;
  const sameMembers = sameLength && currentIds.every((id) => orderedIds.includes(id));
  if (!sameMembers) {
    return res.status(400).json({ message: 'El orden recibido no coincide con las mesas actuales.' });
  }

  const update = db.prepare('UPDATE dining_tables SET sort_order = ?, updated_at = ? WHERE id = ?');
  const timestamp = nowIso();
  const transaction = db.transaction((ids) => {
    ids.forEach((id, index) => update.run(index, timestamp, id));
  });
  transaction(orderedIds);

  notifyOperationsUpdated('tables-reordered');
  return res.json({ message: 'Plano de mesas reordenado correctamente.' });
});

app.get('/api/tables/:id/active-order', (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.id);
  if (!table) {
    return res.status(404).json({ message: 'La mesa solicitada no existe.' });
  }

  const mappedTable = mapTable(getTableRows().find((row) => row.id === req.params.id));
  const order = table.active_order_id ? getOrderById(table.active_order_id) : null;
  const accounts = db.prepare(`
    SELECT o.*, t.number as table_number
    FROM pos_orders o
    LEFT JOIN dining_tables t ON t.id = o.table_id
    WHERE o.table_id = ? AND o.status != 'closed'
    ORDER BY o.account_index ASC, o.opened_at ASC
  `).all(req.params.id).map((row) => getOrderById(row.id));
  return res.json({ table: mappedTable, order, accounts, storage: { databasePath } });
});

app.get('/api/tables/:id/accounts', (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.id);
  if (!table) {
    return res.status(404).json({ message: 'La mesa solicitada no existe.' });
  }

  const accounts = db.prepare(`
    SELECT id
    FROM pos_orders
    WHERE table_id = ? AND status != 'closed'
    ORDER BY account_index ASC, opened_at ASC
  `).all(req.params.id).map((row) => getOrderById(row.id));

  return res.json({ table: mapTable(getTableRows().find((row) => row.id === req.params.id)), accounts, storage: { databasePath } });
});

app.post('/api/tables/:id/open-order', (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.id);
  if (!table) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe.' });
  }

  if (table.active_order_id) {
    const mappedTable = mapTable(getTableRows().find((row) => row.id === req.params.id));
    return res.json({ message: 'La mesa ya tiene un pedido activo.', table: mappedTable, order: getOrderById(table.active_order_id), storage: { databasePath } });
  }

  const createdAt = nowIso();
  const nextOrderNumber = (db.prepare('SELECT COALESCE(MAX(number), 122) as maxNumber FROM pos_orders').get().maxNumber ?? 122) + 1;
  const orderId = `o${nextOrderNumber}`;
  const requestedWaiter = String(req.body?.waiter ?? table.waiter ?? '').trim();
  const waiter = requestedWaiter || 'Sin asignar';
  const tableWaiter = requestedWaiter || null;
  const guests = Math.max(1, Number.parseInt(String(req.body?.guests ?? 4), 10) || 4);
  const settings = getOperationalSettings();

  insertOrder.run(orderId, nextOrderNumber, table.id, 1, 'Cuenta 1', waiter, guests, null, 'open', 'in_progress', null, 'percent', 0, 0, settings.flatFeePerGuest, settings.vatRate, settings.servingFeeRate, 0, 0, 0, 0, 0, createdAt, null, null, createdAt, createdAt);
  recalculateOrder(orderId);
  db.prepare('UPDATE dining_tables SET status = ?, waiter = ?, active_order_id = ?, reserved_for = ?, reserved_at = ?, updated_at = ? WHERE id = ?').run('occupied', tableWaiter, orderId, null, null, createdAt, table.id);
  appendOrderStatusHistory(orderId, null, 'open', waiter, 'pos', 'Apertura de mesa y pedido');

  const mappedTable = mapTable(getTableRows().find((row) => row.id === req.params.id));
  notifyOperationsUpdated('order-opened');
  return res.json({ message: 'Mesa abierta con pedido activo.', table: mappedTable, order: getOrderById(orderId), storage: { databasePath } });
});

app.patch('/api/tables/:id/status', requireActivation, requirePermission('table.status'), (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.id);
  if (!table) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe.' });
  }

  const nextStatus = String(req.body?.status ?? '');
  if (!['available', 'occupied', 'reserved', 'cleaning'].includes(nextStatus)) {
    return res.status(400).json({ message: 'El estado de mesa solicitado no es válido.' });
  }

  if (nextStatus === 'available' && table.active_order_id) {
    return res.status(409).json({ message: 'No puedes marcar una mesa como disponible mientras tenga un pedido activo.' });
  }

  if (nextStatus === 'cleaning' && table.active_order_id) {
    return res.status(409).json({ message: 'No puedes pasar la mesa a limpieza mientras exista un pedido activo.' });
  }

  db.prepare('UPDATE dining_tables SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, nowIso(), table.id);
  const mappedTable = mapTable(getTableRows().find((row) => row.id === req.params.id));
  notifyOperationsUpdated('table-status-updated');
  return res.json({ message: 'Estado de mesa actualizado.', table: mappedTable, order: table.active_order_id ? getOrderById(table.active_order_id) : null, storage: { databasePath } });
});

app.patch('/api/tables/:id', requireActivation, requirePermission('table.update'), (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.id);
  if (!table) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe.' });
  }

  const name = String(req.body?.name ?? '').trim();
  const seats = Number.parseInt(String(req.body?.seats ?? table.seats), 10);
  const locationType = ['mesa', 'barra', 'terraza', 'salon'].includes(String(req.body?.locationType ?? table.location_type)) ? String(req.body?.locationType ?? table.location_type) : table.location_type;
  const waiterInput = req.body?.waiter;
  const reservedForInput = req.body?.reservedFor;
  const reservedAtInput = req.body?.reservedAt;
  const waiter = waiterInput === undefined ? table.waiter : (String(waiterInput ?? '').trim() || null);
  const reservedFor = reservedForInput === undefined ? table.reserved_for : (String(reservedForInput ?? '').trim() || null);
  const reservedAt = reservedAtInput === undefined ? table.reserved_at : (String(reservedAtInput ?? '').trim() || null);

  if (!name) {
    return res.status(400).json({ message: 'El nombre de la mesa es obligatorio.' });
  }

  if (!Number.isFinite(seats) || seats < 1) {
    return res.status(400).json({ message: 'La capacidad de la mesa debe ser mayor o igual a 1.' });
  }

  let nextStatus = table.status;
  if (!table.active_order_id) {
    if (reservedFor || reservedAt) {
      nextStatus = 'reserved';
    } else if (table.status === 'reserved') {
      nextStatus = 'available';
    }
  }

  db.prepare('UPDATE dining_tables SET name = ?, location_type = ?, seats = ?, waiter = ?, reserved_for = ?, reserved_at = ?, status = ?, updated_at = ? WHERE id = ?').run(name, locationType, seats, waiter, reservedFor, reservedAt, nextStatus, nowIso(), table.id);
  if (table.active_order_id) {
    db.prepare('UPDATE pos_orders SET waiter = ?, updated_at = ? WHERE id = ?').run(waiter || 'Sin asignar', nowIso(), table.active_order_id);
  }
  const mappedTable = mapTable(getTableRows().find((row) => row.id === req.params.id));
  notifyOperationsUpdated('table-updated');
  return res.json({ message: 'Mesa actualizada correctamente.', table: mappedTable, order: table.active_order_id ? getOrderById(table.active_order_id) : null, storage: { databasePath } });
});

app.delete('/api/tables/:id', requireActivation, requirePermission('table.delete'), (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.id);
  if (!table) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe.' });
  }

  if (table.active_order_id) {
    return res.status(409).json({ message: 'No puedes eliminar una mesa que tiene un pedido activo.' });
  }

  const deletion = db.prepare('DELETE FROM dining_tables WHERE id = ?').run(table.id);
  if (deletion.changes === 0) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe.' });
  }

  notifyOperationsUpdated('table-deleted');
  return res.json({ message: 'Mesa eliminada correctamente.' });
});

app.post('/api/tables/:id/close-order', requireActivation, requirePermission('order.close'), (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(req.params.id);
  if (!table) {
    return res.status(404).json({ message: 'La mesa seleccionada no existe.' });
  }

  if (!table.active_order_id) {
    return res.status(409).json({ message: 'La mesa no tiene un pedido activo para cerrar.' });
  }

  const timestamp = nowIso();
  const currentOrder = db.prepare('SELECT status, waiter FROM pos_orders WHERE id = ?').get(table.active_order_id);
  db.prepare('UPDATE pos_orders SET status = ?, closed_at = ?, updated_at = ? WHERE id = ?').run('closed', timestamp, timestamp, table.active_order_id);
  db.prepare('UPDATE dining_tables SET status = ?, active_order_id = ?, waiter = ?, reserved_for = ?, reserved_at = ?, updated_at = ? WHERE id = ?').run('available', null, null, null, null, timestamp, table.id);
  appendOrderStatusHistory(table.active_order_id, currentOrder?.status ?? 'open', 'closed', currentOrder?.waiter ?? null, 'pos', 'Cierre de pedido y liberación de mesa');

  const mappedTable = mapTable(getTableRows().find((row) => row.id === req.params.id));
  notifyOperationsUpdated('order-closed');
  return res.json({ message: 'Pedido cerrado y mesa liberada.', table: mappedTable, order: null, storage: { databasePath } });
});

app.post('/api/orders/:id/accounts', requireActivation, requirePermission('order.split-account'), (req, res) => {
  const sourceOrder = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.id);
  if (!sourceOrder) {
    return res.status(404).json({ message: 'No se encontró la cuenta base para abrir una nueva cuenta.' });
  }

  if (!sourceOrder.table_id) {
    return res.status(400).json({ message: 'Solo se pueden abrir cuentas adicionales para pedidos asociados a una mesa.' });
  }

  const table = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(sourceOrder.table_id);
  if (!table) {
    return res.status(404).json({ message: 'No se encontró la mesa asociada a la cuenta.' });
  }

  const createdAt = nowIso();
  const nextOrderNumber = (db.prepare('SELECT COALESCE(MAX(number), 122) as maxNumber FROM pos_orders').get().maxNumber ?? 122) + 1;
  const orderId = `o${nextOrderNumber}`;
  const nextAccountIndex = (db.prepare('SELECT COALESCE(MAX(account_index), 0) as maxAccountIndex FROM pos_orders WHERE table_id = ?').get(table.id).maxAccountIndex ?? 0) + 1;

  insertOrder.run(
    orderId,
    nextOrderNumber,
    table.id,
    nextAccountIndex,
    `Cuenta ${nextAccountIndex}`,
    sourceOrder.waiter,
    sourceOrder.guests,
    sourceOrder.notes,
    'open',
    'in_progress',
    null,
    sourceOrder.discount_type,
    0,
    0,
    sourceOrder.flat_fee,
    sourceOrder.vat_rate,
    sourceOrder.serving_fee_rate,
    0,
    0,
    0,
    0,
    0,
    createdAt,
    null,
    null,
    createdAt,
    createdAt,
  );

  appendOrderStatusHistory(orderId, null, 'open', sourceOrder.waiter ?? null, 'pos', 'Cuenta adicional creada');
  notifyOperationsUpdated('order-account-created');
  return res.status(201).json({ message: 'Nueva cuenta creada correctamente.', order: getOrderById(orderId) });
});

app.patch('/api/orders/:id/discount', requireActivation, requirePermission('order.discount'), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.id);
  if (!order) {
    return res.status(404).json({ message: 'La cuenta seleccionada no existe.' });
  }

  const discountType = String(req.body?.discountType ?? 'percent');
  const discountCode = String(req.body?.discountCode ?? '').trim() || null;
  const discountValue = Number(req.body?.discountValue ?? 0);

  if (!['percent', 'fixed'].includes(discountType)) {
    return res.status(400).json({ message: 'El tipo de descuento no es válido.' });
  }

  if (!Number.isFinite(discountValue) || discountValue < 0) {
    return res.status(400).json({ message: 'El valor del descuento debe ser positivo o cero.' });
  }

  if (discountType === 'percent' && discountValue > 1) {
    return res.status(400).json({ message: 'El descuento porcentual debe estar entre 0 y 100%.' });
  }

  db.prepare('UPDATE pos_orders SET discount_code = ?, discount_type = ?, discount_value = ?, updated_at = ? WHERE id = ?').run(discountCode, discountType, discountValue, nowIso(), order.id);
  recalculateOrder(order.id);
  notifyOperationsUpdated('order-discount-updated');
  return res.json({ message: 'Descuento aplicado correctamente.', order: getOrderById(order.id) });
});

app.post('/api/orders/:id/pay', requireActivation, requirePermission('order.pay'), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.id);
  if (!order) {
    return res.status(404).json({ message: 'La cuenta seleccionada no existe.' });
  }

  if (order.billing_status !== 'payable') {
    return res.status(409).json({ message: 'Solo puedes cobrar cuentas que estén por cobrar.' });
  }

  const settings = getOperationalSettings();
  const timestamp = nowIso();

  db.prepare('UPDATE pos_orders SET billing_status = ?, paid_at = ?, updated_at = ? WHERE id = ?').run('paid', timestamp, timestamp, order.id);

  if (settings.autoCloseAccounts) {
    db.prepare('UPDATE pos_orders SET status = ?, closed_at = ?, updated_at = ? WHERE id = ?').run('closed', timestamp, timestamp, order.id);
  }

  const remainingOpenAccounts = db.prepare(`
    SELECT COUNT(*) as total
    FROM pos_orders
    WHERE table_id = ? AND status != 'closed' AND id != ?
  `).get(order.table_id, order.id).total;

  if (settings.autoCloseAccounts && remainingOpenAccounts === 0 && order.table_id) {
    db.prepare('UPDATE dining_tables SET status = ?, active_order_id = ?, waiter = ?, reserved_for = ?, reserved_at = ?, updated_at = ? WHERE id = ?').run('available', null, null, null, null, timestamp, order.table_id);
  } else if (order.table_id) {
    const nextActiveAccount = db.prepare(`
      SELECT id
      FROM pos_orders
      WHERE table_id = ? AND status != 'closed'
      ORDER BY account_index ASC, opened_at ASC
      LIMIT 1
    `).get(order.table_id);
    db.prepare('UPDATE dining_tables SET active_order_id = ?, updated_at = ? WHERE id = ?').run(nextActiveAccount?.id ?? null, timestamp, order.table_id);
  }

  appendOrderStatusHistory(order.id, order.status, settings.autoCloseAccounts ? 'closed' : order.status, order.waiter ?? null, 'pos', 'Cobro procesado en caja');
  notifyOperationsUpdated('order-paid');
  return res.json({ message: settings.autoCloseAccounts ? 'Pago registrado y cuenta cerrada.' : 'Pago registrado correctamente.', order: getOrderById(order.id) });
});

app.get('/api/orders/active', (_req, res) => {
  return res.json(getActiveOrdersPayload());
});

app.post('/api/orders/:id/items', requireActivation, requirePermission('order.edit'), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.id);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  const menuItemId = String(req.body?.menuItemId ?? '');
  const menuItem = db.prepare('SELECT id, name, price FROM menu_items WHERE id = ?').get(menuItemId);
  if (!menuItem) {
    return res.status(404).json({ message: 'El producto seleccionado ya no existe en el catálogo.' });
  }

  const existingLine = db.prepare('SELECT * FROM pos_order_items WHERE order_id = ? AND menu_item_id = ?').get(order.id, menuItemId);
  if (existingLine) {
    const nextQuantity = existingLine.quantity + 1;
    db.prepare('UPDATE pos_order_items SET quantity = ?, line_subtotal_amount = ?, updated_at = ? WHERE id = ?').run(nextQuantity, roundMoney(menuItem.price * nextQuantity), nowIso(), existingLine.id);
  } else {
    const timestamp = nowIso();
    insertOrderItem.run(buildOrderItemId(), order.id, menuItem.id, menuItem.name, menuItem.price, 1, null, roundMoney(menuItem.price), timestamp, timestamp);
  }

  recalculateOrder(order.id);
  notifyOperationsUpdated('order-item-added');
  return res.json({ message: 'Producto agregado al pedido.', order: getOrderById(order.id) });
});

app.patch('/api/orders/:id/items/:itemId', requireActivation, requirePermission('order.edit'), (req, res) => {
  const order = db.prepare('SELECT id FROM pos_orders WHERE id = ?').get(req.params.id);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  const line = db.prepare('SELECT * FROM pos_order_items WHERE id = ? AND order_id = ?').get(req.params.itemId, req.params.id);
  if (!line) {
    return res.status(404).json({ message: 'La línea del pedido ya no existe.' });
  }

  const quantity = Number.parseInt(String(req.body?.quantity ?? 0), 10);
  if (!Number.isFinite(quantity) || quantity < 1) {
    return res.status(400).json({ message: 'La cantidad debe ser mayor o igual a 1.' });
  }

  db.prepare('UPDATE pos_order_items SET quantity = ?, line_subtotal_amount = ?, updated_at = ? WHERE id = ?').run(quantity, roundMoney(line.unit_price_snapshot * quantity), nowIso(), line.id);
  recalculateOrder(req.params.id);
  notifyOperationsUpdated('order-item-updated');
  return res.json({ message: 'Cantidad actualizada.', order: getOrderById(req.params.id) });
});

app.delete('/api/orders/:id/items/:itemId', requireActivation, requirePermission('order.edit'), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.id);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  const deletion = db.prepare('DELETE FROM pos_order_items WHERE id = ? AND order_id = ?').run(req.params.itemId, req.params.id);
  if (deletion.changes === 0) {
    return res.status(404).json({ message: 'La línea del pedido ya no existe.' });
  }

  recalculateOrder(req.params.id);
  notifyOperationsUpdated('order-item-deleted');
  return res.json({ message: 'Producto eliminado del pedido.', order: getOrderById(req.params.id) });
});

app.patch('/api/orders/:id/guests', requireActivation, requirePermission('order.edit'), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.id);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  const guests = Number.parseInt(String(req.body?.guests ?? 1), 10);
  if (!Number.isFinite(guests) || guests < 1) {
    return res.status(400).json({ message: 'La cantidad de comensales debe ser mayor o igual a 1.' });
  }

  db.prepare('UPDATE pos_orders SET guests = ?, updated_at = ? WHERE id = ?').run(guests, nowIso(), order.id);
  recalculateOrder(order.id);
  notifyOperationsUpdated('order-guests-updated');
  return res.json({ message: 'Comensales actualizados.', order: getOrderById(order.id) });
});

app.patch('/api/orders/:id/status', requireActivation, requirePermission('kitchen.advance'), (req, res) => {
  const order = db.prepare('SELECT * FROM pos_orders WHERE id = ?').get(req.params.id);
  if (!order) {
    return res.status(404).json({ message: 'El pedido seleccionado no existe.' });
  }

  const nextStatus = String(req.body?.status ?? '');
  const allowedStatuses = ['open', 'preparing', 'ready', 'served'];
  if (!allowedStatuses.includes(nextStatus)) {
    return res.status(400).json({ message: 'El estado operativo solicitado no es válido para cocina.' });
  }

  const transitionMap = {
    open: ['preparing'],
    preparing: ['ready'],
    ready: ['served'],
    served: [],
  };

  const allowedNext = transitionMap[order.status] ?? [];
  if (!allowedNext.includes(nextStatus) && order.status !== nextStatus) {
    return res.status(409).json({ message: 'La transición de estado solicitada no es válida para este pedido.' });
  }

  const nextBillingStatus = nextStatus === 'served'
    ? 'payable'
    : order.billing_status ?? 'in_progress';

  db.prepare('UPDATE pos_orders SET status = ?, billing_status = ?, updated_at = ? WHERE id = ?').run(nextStatus, nextBillingStatus, nowIso(), order.id);
  appendOrderStatusHistory(order.id, order.status, nextStatus, order.waiter ?? null, 'kitchen', 'Cambio de estado operativo de cocina');
  notifyOperationsUpdated('order-status-updated');
  return res.json({ message: 'Estado del pedido actualizado.', order: getOrderById(order.id) });
});

app.use((error, _req, res, _next) => {
  const statusCode = error?.statusCode ?? 500;
  res.status(statusCode).json({ message: error?.message ?? 'Ocurrió un error inesperado en la API local.' });
});

app.listen(port, () => {
  console.log(`SQLite POS API lista en http://127.0.0.1:${port}`);
  console.log(`Base local: ${databasePath}`);
});