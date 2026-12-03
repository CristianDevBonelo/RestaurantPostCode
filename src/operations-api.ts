import { getTerminalId } from './terminal-id';
import type { CashSession, OperationsEventMessage, PaymentTender, PosOrder, PosOrderStatus, PublicQrTablePayload, QrEntryMode, ServiceAlert, Table, TableLocationType, TableQrConfiguration, TableStatus } from './types';
import { resolveApiBase } from './api-base';

interface TablesResponseBody {
  tables: Table[];
  storage?: {
    databasePath?: string;
  };
}

interface TableOrderResponseBody {
  table: Table;
  order: PosOrder | null;
  accounts?: PosOrder[];
  message?: string;
  storage?: {
    databasePath?: string;
  };
}

interface TableAccountsResponseBody {
  table: Table;
  accounts: PosOrder[];
  storage?: {
    databasePath?: string;
  };
}

interface OrderResponseBody {
  order: PosOrder;
  message?: string;
  paymentIds?: string[];
  idempotent?: boolean;
}

interface CashSessionResponseBody {
  cashSession: CashSession | null;
  message?: string;
}

interface OrdersResponseBody {
  orders: PosOrder[];
  message?: string;
}

interface QrTablesResponseBody {
  tables: Array<{
    table: Table;
    settings: TableQrConfiguration['settings'];
    publicPath: string;
  }>;
  message?: string;
}

interface ServiceAlertsResponseBody {
  alerts: ServiceAlert[];
  message?: string;
}

interface TableMutationResponseBody {
  table: Table;
  order: PosOrder | null;
  message?: string;
}

interface TableCreateResponseBody {
  table: Table;
  message?: string;
}

class OperationsApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OperationsApiError';
  }
}

function resolveEventsUrl(filters?: { client?: string; actor?: string; terminalId?: string }) {
  const params = new URLSearchParams();
  if (filters?.client) {
    params.set('client', filters.client);
  }
  if (filters?.actor) {
    params.set('actor', filters.actor);
  }
  if (filters?.terminalId) {
    params.set('terminalId', filters.terminalId);
  }

  const query = params.toString();
  const apiBase = resolveApiBase();
  return `${apiBase}/events${query ? `?${query}` : ''}`;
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
    throw new OperationsApiError(`No se pudo conectar con la API local para ${actionLabel}. Verifica que esté ejecutándose con npm run api o npm run dev:full.`);
  }

  const raw = await response.text();
  let body: ({ message?: string } & T) | undefined;

  try {
    body = raw ? JSON.parse(raw) as { message?: string } & T : {} as { message?: string } & T;
  } catch {
    throw new OperationsApiError(`La API local devolvió una respuesta inválida al ${actionLabel}.`);
  }

  if (!response.ok) {
    throw new OperationsApiError(body?.message ?? `No se pudo completar la operación: ${actionLabel}.`);
  }

  return body as T;
}

export async function fetchTables() {
  return request<TablesResponseBody>('/tables', 'cargar mesas');
}

export async function fetchActiveOrderForTable(tableId: string) {
  return request<TableOrderResponseBody>(`/tables/${tableId}/active-order`, 'cargar el pedido activo de la mesa');
}

export async function fetchAccountsForTable(tableId: string) {
  return request<TableAccountsResponseBody>(`/tables/${tableId}/accounts`, 'cargar las cuentas activas de la mesa');
}

export async function openOrderForTable(tableId: string, input?: { waiter?: string; guests?: number }) {
  return request<TableOrderResponseBody>(`/tables/${tableId}/open-order`, 'abrir una mesa con pedido', {
    method: 'POST',
    body: JSON.stringify(input ?? {}),
  });
}

export async function createAdditionalAccount(orderId: string) {
  return request<OrderResponseBody>(`/orders/${orderId}/accounts`, 'crear una nueva cuenta del pedido', {
    method: 'POST',
  });
}

export async function applyOrderDiscount(orderId: string, input: { discountCode?: string; discountType: 'percent' | 'fixed'; discountValue: number }) {
  return request<OrderResponseBody>(`/orders/${orderId}/discount`, 'aplicar un descuento a la cuenta', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function settleOrderPayment(orderId: string, tenders: PaymentTender[]) {
  return request<OrderResponseBody>(`/orders/${orderId}/pay`, 'registrar el pago de la cuenta', {
    method: 'POST',
    body: JSON.stringify({ tenders }),
  });
}

export async function fetchCurrentCashSession() {
  return request<CashSessionResponseBody>('/cash-session', 'consultar la sesión de caja');
}

export async function openCashSession(openingAmountCop: number) {
  return request<CashSessionResponseBody>('/cash-session/open', 'abrir la caja principal', {
    method: 'POST',
    body: JSON.stringify({ openingAmountCop }),
  });
}

export async function closeCashSession(sessionId: string, countedAmountCop: number) {
  return request<CashSessionResponseBody>('/cash-session/close', 'cerrar la caja principal', {
    method: 'POST',
    body: JSON.stringify({ sessionId, countedAmountCop }),
  });
}

export async function sendOrderToKitchen(orderId: string) {
  return request<OrderResponseBody>(`/waiter/orders/${orderId}/send-to-kitchen`, 'enviar el pedido a cocina', {
    method: 'POST',
  });
}

export async function setTableStatus(tableId: string, status: TableStatus) {
  return request<TableOrderResponseBody>(`/tables/${tableId}/status`, `cambiar el estado de la mesa a ${status}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function createTable(input?: { name?: string; seats?: number; locationType?: TableLocationType }) {
  return request<TableCreateResponseBody>('/tables', 'crear una nueva mesa', {
    method: 'POST',
    body: JSON.stringify(input ?? {}),
  });
}

export async function reorderTables(orderedIds: string[]) {
  return request<{ message?: string }>('/tables/reorder', 'reordenar mesas del plano', {
    method: 'POST',
    body: JSON.stringify({ orderedIds }),
  });
}

export async function updateTable(tableId: string, input: { name: string; seats: number; waiter?: string; reservedFor?: string; reservedAt?: string; locationType?: TableLocationType }) {
  return request<TableMutationResponseBody>(`/tables/${tableId}`, 'actualizar los datos de la mesa', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteTable(tableId: string) {
  return request<{ message?: string }>(`/tables/${tableId}`, 'eliminar la mesa', {
    method: 'DELETE',
  });
}

export async function closeOrderForTable(tableId: string) {
  return request<TableMutationResponseBody>(`/tables/${tableId}/close-order`, 'cerrar el pedido activo y liberar la mesa', {
    method: 'POST',
  });
}

export async function fetchActiveOrders() {
  return request<OrdersResponseBody>('/orders/active', 'cargar pedidos activos de cocina');
}

export async function fetchQrTables() {
  return request<QrTablesResponseBody>('/qr/tables', 'cargar la configuración QR por mesa');
}

export async function updateQrTable(tableId: string, input: {
  enabled: boolean;
  defaultMode: QrEntryMode;
  allowCallWaiter: boolean;
  allowViewAccount: boolean;
  allowSelfOrder: boolean;
  welcomeTitle: string;
  welcomeMessage: string;
}) {
  return request<QrTablesResponseBody>(`/qr/tables/${tableId}`, 'guardar la configuración QR de la mesa', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function fetchPublicQrTable(tableId: string) {
  return request<PublicQrTablePayload>(`/public/qr/tables/${tableId}`, 'cargar el acceso QR público de la mesa');
}

export async function createPublicQrAlert(tableId: string, type: 'waiter' | 'account') {
  return request<{ message: string }>(`/public/qr/tables/${tableId}/alerts`, 'enviar una solicitud desde el QR de la mesa', {
    method: 'POST',
    body: JSON.stringify({ type }),
  });
}

export async function createPublicQrOrder(tableId: string, items: Array<{ menuItemId: string; quantity: number }>) {
  return request<{ message: string; order: PosOrder; table: Table; alerts: ServiceAlert[] }>(`/public/qr/tables/${tableId}/order`, 'enviar un pedido desde el QR de la mesa', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export async function fetchServiceAlerts() {
  return request<ServiceAlertsResponseBody>('/service-alerts', 'cargar alertas operativas');
}

export async function resolveServiceAlert(alertId: string) {
  return request<ServiceAlertsResponseBody>(`/service-alerts/${alertId}/resolve`, 'resolver una alerta operativa', {
    method: 'PATCH',
  });
}

export async function updateOrderStatus(orderId: string, status: PosOrderStatus) {
  return request<OrderResponseBody>(`/orders/${orderId}/status`, 'actualizar el estado operativo del pedido', {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function addItemToOrder(orderId: string, menuItemId: string) {
  return request<OrderResponseBody>(`/orders/${orderId}/items`, 'agregar un producto al pedido', {
    method: 'POST',
    body: JSON.stringify({ menuItemId, quantityDelta: 1 }),
  });
}

export async function updateOrderItemQuantity(orderId: string, itemId: string, quantity: number) {
  return request<OrderResponseBody>(`/orders/${orderId}/items/${itemId}`, 'actualizar la cantidad de un producto', {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
}

export async function deleteOrderItem(orderId: string, itemId: string) {
  return request<OrderResponseBody>(`/orders/${orderId}/items/${itemId}`, 'eliminar un producto del pedido', {
    method: 'DELETE',
  });
}

export async function updateOrderGuests(orderId: string, guests: number) {
  return request<OrderResponseBody>(`/orders/${orderId}/guests`, 'actualizar la cantidad de comensales', {
    method: 'PATCH',
    body: JSON.stringify({ guests }),
  });
}

export function subscribeToOperationsEvents(onMessage: (event: OperationsEventMessage) => void, filters?: { client?: 'pos-main' | 'waiter-apk' | 'kitchen-desktop' | 'public-qr'; actor?: string; terminalId?: string }) {
  const source = new EventSource(resolveEventsUrl(filters));

  source.addEventListener('operations-updated', (event) => {
    try {
      const payload = JSON.parse((event as MessageEvent<string>).data) as OperationsEventMessage;
      onMessage(payload);
    } catch {
      onMessage({ type: 'operations-updated', timestamp: new Date().toISOString() });
    }
  });

  return source;
}