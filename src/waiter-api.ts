import { getTerminalId } from './terminal-id';
import type { MenuCategory, MenuItem, PosOrder, ServiceAlert, Table } from './types';
import { resolveApiBase } from './api-base';

class WaiterApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WaiterApiError';
  }
}

interface WaiterCatalogResponseBody {
  categories: MenuCategory[];
  menuItems: MenuItem[];
}

interface WaiterTablesResponseBody {
  tables: Table[];
}

interface WaiterOrdersResponseBody {
  orders: PosOrder[];
}

interface WaiterOrderResponseBody {
  order: PosOrder;
  message?: string;
}

export interface WaiterKitchenSummary {
  status: string;
  readyCount: number;
  pendingCount: number;
  preparingCount: number;
  deliveredCount: number;
}

export interface WaiterAlert extends ServiceAlert {}

export interface WaiterTable extends Table {
  activeAlerts?: WaiterAlert[];
  kitchenSummary?: WaiterKitchenSummary;
}

export interface WaiterTableDetail {
  table: WaiterTable;
  activeOrder: PosOrder | null;
  accounts: PosOrder[];
  kitchenSummary: WaiterKitchenSummary;
  serviceAlerts: WaiterAlert[];
}

export interface WaiterOrderTimelineEntry {
  id: string;
  fromStatus?: string;
  toStatus: string;
  changedBy?: string;
  source: string;
  note?: string;
  createdAt: string;
}

export interface WaiterOrderDetail {
  order: PosOrder;
  accounts: PosOrder[];
  kitchenTimeline: WaiterOrderTimelineEntry[];
}

export interface WaiterKitchenStatus {
  status: string;
  lines: Array<{ id: string; productName: string; quantity: number; status: string }>;
  readyCount: number;
  pendingCount: number;
  preparingCount: number;
  deliveredCount: number;
}

interface WaiterTableResponseBody {
  table: WaiterTable;
  order?: PosOrder | null;
  activeOrder?: PosOrder | null;
  message?: string;
}

interface WaiterTableDetailResponseBody extends WaiterTableDetail {}

interface WaiterOrderDetailResponseBody extends WaiterOrderDetail {
  message?: string;
}

interface WaiterAlertsResponseBody {
  alerts: WaiterAlert[];
  message?: string;
}

interface WaiterKitchenStatusResponseBody extends WaiterKitchenStatus {}

interface WaiterSplitResponseBody {
  sourceOrder: PosOrder;
  targetOrder: PosOrder;
  accounts: PosOrder[];
  message?: string;
}

export interface WaiterSplitInput {
  targetAccountId?: string;
  items: Array<{ itemId: string; quantity: number }>;
}

export interface WaiterSplitResult {
  sourceOrder: PosOrder;
  targetOrder: PosOrder;
  accounts: PosOrder[];
}

async function request<T>(path: string, actionLabel: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    const apiBase = resolveApiBase();
    response = await fetch(`${apiBase}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        'x-pos-terminal-id': getTerminalId(),
        ...(init?.headers ?? {}),
      },
      ...init,
    });
  } catch {
    throw new WaiterApiError(`No se pudo conectar con la API local del cliente de mesero para ${actionLabel}.`);
  }

  const raw = await response.text();
  let body: ({ message?: string } & T) | undefined;

  try {
    body = raw ? JSON.parse(raw) as { message?: string } & T : {} as { message?: string } & T;
  } catch {
    throw new WaiterApiError(`La API local devolvió una respuesta inválida al ${actionLabel}.`);
  }

  if (!response.ok) {
    throw new WaiterApiError(body?.message ?? `No se pudo completar la operación del cliente de mesero: ${actionLabel}.`);
  }

  return body as T;
}

export async function fetchWaiterCatalog() {
  return request<WaiterCatalogResponseBody>('/waiter/catalog', 'cargar el catálogo del mesero');
}

export async function fetchWaiterTables() {
  return request<WaiterTablesResponseBody>('/waiter/tables', 'cargar las mesas visibles del mesero');
}

export async function fetchWaiterActiveOrders() {
  return request<WaiterOrdersResponseBody>('/waiter/orders/active', 'cargar los pedidos activos del mesero');
}

export async function createWaiterTableOrder(tableId: string, input: { guests?: number; notes?: string; sendToKitchen?: boolean; items: Array<{ menuItemId: string; quantity: number; notes?: string }> }) {
  return request<WaiterOrderResponseBody>(`/waiter/tables/${tableId}/orders`, 'crear o actualizar el pedido de la mesa', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchWaiterTableDetail(tableId: string) {
  return request<WaiterTableDetailResponseBody>(`/waiter/tables/${tableId}`, 'cargar el detalle de la mesa');
}

export async function fetchWaiterOrderDetail(orderId: string) {
  return request<WaiterOrderDetailResponseBody>(`/waiter/orders/${orderId}`, 'cargar el detalle del pedido');
}

export async function fetchWaiterKitchenStatus(orderId: string) {
  return request<WaiterKitchenStatusResponseBody>(`/waiter/orders/${orderId}/kitchen-status`, 'cargar el estado de cocina del pedido');
}

export async function fetchWaiterAlerts() {
  return request<WaiterAlertsResponseBody>('/waiter/alerts', 'cargar las alertas operativas del mesero');
}

export async function markWaiterAlertRead(alertId: string) {
  return request<WaiterAlertsResponseBody>(`/waiter/alerts/${alertId}/read`, 'marcar una alerta como atendida', {
    method: 'PATCH',
  });
}

export async function transferWaiterTable(tableId: string, targetWaiterId: string) {
  return request<WaiterTableResponseBody>(`/waiter/tables/${tableId}/transfer`, 'transferir una mesa a otro mesero', {
    method: 'PATCH',
    body: JSON.stringify({ targetWaiterId }),
  });
}

export async function splitWaiterOrder(orderId: string, input: WaiterSplitInput) {
  return request<WaiterSplitResponseBody>(`/waiter/orders/${orderId}/split`, 'dividir una cuenta en otra cuenta', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function requestWaiterBilling(orderId: string) {
  return request<{ message?: string }>(`/waiter/orders/${orderId}/request-billing`, 'solicitar cobro para el pedido', {
    method: 'POST',
  });
}

export async function sendWaiterOrderToKitchen(orderId: string) {
  return request<WaiterOrderResponseBody>(`/waiter/orders/${orderId}/send-to-kitchen`, 'enviar el pedido a cocina', {
    method: 'POST',
  });
}

export async function markWaiterOrderServed(orderId: string) {
  return request<WaiterOrderResponseBody>(`/waiter/orders/${orderId}/mark-served`, 'marcar el pedido como entregado en mesa', {
    method: 'POST',
  });
}

export async function markWaiterOrderPickedUp(orderId: string) {
  return request<WaiterOrderResponseBody>(`/waiter/orders/${orderId}/pick-up`, 'marcar el pedido como retirado de cocina', {
    method: 'POST',
  });
}

export async function createWaiterAdditionalAccount(orderId: string) {
  return request<WaiterOrderResponseBody>(`/waiter/orders/${orderId}/accounts`, 'crear una cuenta adicional para la mesa', {
    method: 'POST',
    body: '{}',
  });
}

export async function selectWaiterAccount(orderId: string, accountId: string) {
  return request<WaiterOrderResponseBody>(`/waiter/orders/${orderId}/accounts/${accountId}/select`, 'seleccionar una cuenta activa para la mesa', {
    method: 'PATCH',
    body: '{}',
  });
}
