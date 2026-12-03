import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { SAMPLE_ORDERS, TABLES } from './data';
import {
  addItemToOrder,
  applyOrderDiscount,
  closeOrderForTable,
  createAdditionalAccount,
  createTable,
  fetchQrTables,
  fetchServiceAlerts,
  deleteTable,
  deleteOrderItem,
  fetchAccountsForTable,
  fetchActiveOrders,
  fetchActiveOrderForTable,
  fetchTables,
  openOrderForTable,
  reorderTables,
  resolveServiceAlert,
  setTableStatus,
  subscribeToOperationsEvents,
  settleOrderPayment,
  sendOrderToKitchen,
  updateTable,
  updateQrTable,
  updateOrderStatus,
  updateOrderGuests,
  updateOrderItemQuantity,
} from './operations-api';
import { useNotifications } from './notifications';
import { getTerminalId, resolveTerminalStorageKey } from './terminal-id';
import { primeMobileAudio, triggerMobileAlertFeedback } from './mobile-alerts';
import { resolveOperationalFeedback } from './operations-feedback';
import { useAuth } from './auth';
import type { OperationsEventMessage, PaymentTender, PosOrder, PosOrderItem, QrEntryMode, ServiceAlert, Table, TableLocationType, TableQrConfiguration, TableStatus } from './types';

function getOperationsSelectionStorageKey() {
  return `resto-pos-selection:${resolveTerminalStorageKey()}`;
}

function loadStoredOperationsSelection() {
  if (typeof window === 'undefined') {
    return { tableId: null as string | null, accountId: null as string | null };
  }

  try {
    const raw = window.localStorage.getItem(getOperationsSelectionStorageKey());
    if (!raw) {
      return { tableId: null as string | null, accountId: null as string | null };
    }

    const parsed = JSON.parse(raw) as { tableId?: unknown; accountId?: unknown };
    return {
      tableId: typeof parsed?.tableId === 'string' && parsed.tableId.trim() ? parsed.tableId : null,
      accountId: typeof parsed?.accountId === 'string' && parsed.accountId.trim() ? parsed.accountId : null,
    };
  } catch {
    return { tableId: null as string | null, accountId: null as string | null };
  }
}

function persistOperationsSelection(tableId: string | null, accountId: string | null) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(getOperationsSelectionStorageKey(), JSON.stringify({ tableId, accountId }));
}

interface OperationsContextValue {
  tables: Table[];
  activeOrders: PosOrder[];
  visibleAccounts: PosOrder[];
  selectedTableId: string | null;
  selectedAccountId: string | null;
  selectedTable: Table | null;
  activeOrder: PosOrder | null;
  databasePath: string | null;
  isLoading: boolean;
  isSyncing: boolean;
  backendMessage: string | null;
  usingFallbackData: boolean;
  qrTables: TableQrConfiguration[];
  serviceAlerts: ServiceAlert[];
  selectTable: (tableId: string | null) => void;
  selectAccount: (orderId: string | null) => void;
  updateQrTableSettings: (tableId: string, input: { enabled: boolean; defaultMode: QrEntryMode; allowCallWaiter: boolean; allowViewAccount: boolean; allowSelfOrder: boolean; welcomeTitle: string; welcomeMessage: string }) => Promise<{ ok: boolean; message: string }>;
  resolveAlert: (alertId: string) => Promise<{ ok: boolean; message: string }>;
  createTableRecord: (input?: { name?: string; seats?: number; locationType?: TableLocationType }) => Promise<{ ok: boolean; message: string; tableId?: string }>;
  deleteTableRecord: (tableId: string) => Promise<{ ok: boolean; message: string }>;
  updateTableDetails: (tableId: string, input: { name: string; seats: number; waiter?: string; reservedFor?: string; reservedAt?: string; locationType?: TableLocationType }) => Promise<{ ok: boolean; message: string }>;
  reorderTableLayout: (orderedIds: string[]) => Promise<{ ok: boolean; message: string }>;
  closeTableOrder: (tableId: string) => Promise<{ ok: boolean; message: string }>;
  openTableService: (tableId: string) => Promise<{ ok: boolean; message: string }>;
  changeTableStatus: (tableId: string, status: TableStatus) => Promise<{ ok: boolean; message: string }>;
  changeOrderStatus: (orderId: string, status: PosOrder['status']) => Promise<{ ok: boolean; message: string }>;
  sendActiveOrderToKitchen: (orderId: string) => Promise<{ ok: boolean; message: string }>;
  addItemToActiveOrder: (menuItemId: string) => Promise<{ ok: boolean; message: string }>;
  addItemToTableOrder: (tableId: string, menuItemId: string) => Promise<{ ok: boolean; message: string }>;
  createNewAccountForActiveOrder: () => Promise<{ ok: boolean; message: string; orderId?: string }>;
  applyDiscountToActiveOrder: (input: { discountCode?: string; discountType: 'percent' | 'fixed'; discountValue: number }) => Promise<{ ok: boolean; message: string }>;
  settleActiveOrderPayment: (tenders: PaymentTender[]) => Promise<{ ok: boolean; message: string; order?: PosOrder }>;
  changeActiveOrderItemQuantity: (itemId: string, delta: number) => Promise<{ ok: boolean; message: string }>;
  removeItemFromActiveOrder: (itemId: string) => Promise<{ ok: boolean; message: string }>;
  setActiveOrderGuests: (guests: number) => Promise<{ ok: boolean; message: string }>;
  refreshOperations: () => Promise<void>;
}

const OperationsContext = createContext<OperationsContextValue | null>(null);

function mapFallbackOrder() {
  const byId = new Map<string, PosOrder>();

  for (const order of SAMPLE_ORDERS) {
    const derivedStatus: PosOrder['status'] = order.status === 'pending'
      ? 'open'
      : order.status === 'preparing'
        ? 'preparing'
        : order.status === 'ready'
          ? 'ready'
          : 'served';

    byId.set(order.id, {
      id: order.id,
      number: order.number,
      tableId: order.tableId,
      tableNumber: order.tableNumber,
      accountLabel: 'Cuenta 1',
      accountIndex: 1,
      waiter: order.waiter,
      guests: order.guests,
      notes: order.notes,
      status: derivedStatus,
      billingStatus: derivedStatus === 'served' ? 'payable' : 'in_progress',
      discountType: 'percent',
      discountValue: 0,
      discountAmount: 0,
      paidAmount: 0,
      balanceDue: 0,
      flatFee: order.flatFee,
      vatRate: order.vatRate,
      servingFeeRate: order.servingFeeRate,
      subtotal: order.items.reduce((sum, line) => sum + (line.item.price * line.quantity), 0),
      vat: 0,
      serving: order.items.reduce((sum, line) => sum + (line.item.price * line.quantity), 0) * order.servingFeeRate,
      flatTotal: order.flatFee * order.guests,
      total: 0,
      items: order.items.map((line, index) => ({
        id: `${order.id}-${index}`,
        menuItemId: line.item.id,
        productName: line.item.name,
        unitPrice: line.item.price,
        quantity: line.quantity,
        notes: undefined,
        subtotal: line.item.price * line.quantity,
      } satisfies PosOrderItem)),
      openedAt: order.createdAt.toISOString(),
      updatedAt: order.createdAt.toISOString(),
    });
  }

  for (const order of byId.values()) {
    order.total = order.subtotal + order.vat + order.serving + order.flatTotal;
    order.balanceDue = order.total;
  }

  return byId;
}

const FALLBACK_ORDERS = mapFallbackOrder();

const FALLBACK_TABLES: Table[] = TABLES.map((table) => {
  const activeOrder = table.orderId ? FALLBACK_ORDERS.get(table.orderId) : null;
  return {
    ...table,
    currentOrderNumber: activeOrder?.number,
    currentOrderTotal: activeOrder?.total,
    currentOrderOpenedAt: activeOrder?.openedAt,
  };
});

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return 'No se pudo sincronizar la operación con la base local.';
}

function resolveOperationsClient() {
  const storageKey = resolveTerminalStorageKey();
  return storageKey === 'kitchen-terminal-id' ? 'kitchen-desktop' : 'pos-main';
}

export function OperationsProvider({ children }: { children: ReactNode }) {
  const clientId = resolveOperationsClient();
  const terminalId = getTerminalId();
  const { session, can } = useAuth();
  const { notify, notifyResult } = useNotifications();
  const canLoadQrTables = Boolean(session && can('settings.manage'));
  const initialSelection = loadStoredOperationsSelection();
  const [tables, setTables] = useState<Table[]>(FALLBACK_TABLES);
  const [activeOrders, setActiveOrders] = useState<PosOrder[]>(Array.from(FALLBACK_ORDERS.values()).filter((order) => order.status !== 'closed'));
  const [visibleAccounts, setVisibleAccounts] = useState<PosOrder[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(initialSelection.tableId);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(initialSelection.accountId);
  const [activeOrder, setActiveOrder] = useState<PosOrder | null>(null);
  const [databasePath, setDatabasePath] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [backendMessage, setBackendMessage] = useState<string | null>(null);
  const [usingFallbackData, setUsingFallbackData] = useState(false);
  const [hasLoadedRealData, setHasLoadedRealData] = useState(false);
  const [qrTables, setQrTables] = useState<TableQrConfiguration[]>([]);
  const [serviceAlerts, setServiceAlerts] = useState<ServiceAlert[]>([]);

  const selectedTable = useMemo(() => tables.find((table) => table.id === selectedTableId) ?? null, [selectedTableId, tables]);
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:8443';

  useEffect(() => {
    persistOperationsSelection(selectedTableId, selectedAccountId);
  }, [selectedAccountId, selectedTableId]);

  const loadTables = async () => {
    const response = await fetchTables();
    setTables(response.tables);
    setDatabasePath(response.storage?.databasePath ?? null);
    setBackendMessage(null);
    setUsingFallbackData(false);
    setHasLoadedRealData(true);
  };

  const loadKitchenOrders = async () => {
    if (usingFallbackData) {
      setActiveOrders(Array.from(FALLBACK_ORDERS.values()).filter((order) => order.status !== 'closed'));
      return;
    }

    const response = await fetchActiveOrders();
    setActiveOrders(response.orders);
  };

  const loadQrTables = async () => {
    const response = await fetchQrTables();
    setQrTables(response.tables.map((entry) => ({
      table: entry.table,
      settings: entry.settings,
      publicUrl: `${currentOrigin}/${entry.publicPath}`,
    })));
  };

  const loadOptionalQrTables = async () => {
    if (!canLoadQrTables) {
      setQrTables([]);
      return;
    }

    try {
      await loadQrTables();
    } catch {
      setQrTables([]);
    }
  };

  const loadServiceAlerts = async () => {
    const response = await fetchServiceAlerts();
    setServiceAlerts(response.alerts);
  };

  const loadAccountsForTable = async (tableId: string | null) => {
    if (!tableId) {
      setVisibleAccounts([]);
      return;
    }

    if (usingFallbackData) {
      const fallbackTable = FALLBACK_TABLES.find((table) => table.id === tableId);
      const fallbackOrder = fallbackTable?.orderId ? FALLBACK_ORDERS.get(fallbackTable.orderId) ?? null : null;
      setVisibleAccounts(fallbackOrder ? [fallbackOrder] : []);
      return;
    }

    const response = await fetchAccountsForTable(tableId);
    setVisibleAccounts(response.accounts);
  };

  const loadActiveOrder = async (tableId: string | null) => {
    if (!tableId) {
      setActiveOrder(null);
      return;
    }

    if (usingFallbackData) {
      const fallbackTable = FALLBACK_TABLES.find((table) => table.id === tableId);
      setActiveOrder(fallbackTable?.orderId ? FALLBACK_ORDERS.get(fallbackTable.orderId) ?? null : null);
      return;
    }

    const response = await fetchActiveOrderForTable(tableId);
    const accounts = response.accounts ?? [];
    setVisibleAccounts(accounts);
    const nextActiveOrder = selectedAccountId
      ? accounts.find((order) => order.id === selectedAccountId) ?? response.order
      : response.order;
    setActiveOrder(nextActiveOrder);
    setSelectedAccountId(nextActiveOrder?.id ?? null);
  };

  const refreshOperations = async () => {
    try {
      await loadTables();
      await loadKitchenOrders();
      await loadOptionalQrTables();
      await loadServiceAlerts();
      await loadActiveOrder(selectedTableId);
    } catch (error) {
      if (!hasLoadedRealData) {
        setTables(FALLBACK_TABLES);
        setActiveOrders(Array.from(FALLBACK_ORDERS.values()).filter((order) => order.status !== 'closed'));
        setDatabasePath(null);
        setUsingFallbackData(true);
        setQrTables([]);
        setServiceAlerts([]);
      }
      setBackendMessage(getErrorMessage(error));
      if (!hasLoadedRealData && selectedTableId) {
        const fallbackTable = FALLBACK_TABLES.find((table) => table.id === selectedTableId);
        const fallbackOrder = fallbackTable?.orderId ? FALLBACK_ORDERS.get(fallbackTable.orderId) ?? null : null;
        setVisibleAccounts(fallbackOrder ? [fallbackOrder] : []);
        setActiveOrder(fallbackOrder);
      } else if (!hasLoadedRealData) {
        setVisibleAccounts([]);
        setActiveOrder(null);
      }
    }
  };

  const refreshByScopes = async (event: OperationsEventMessage) => {
    const scopes = event.scopes ?? [];

    try {
      const tasks: Promise<void>[] = [];

      if (scopes.length === 0 || scopes.some((scope) => scope === 'tables' || scope === 'waiter')) {
        tasks.push(loadTables());
      }

      if (scopes.length === 0 || scopes.some((scope) => scope === 'orders' || scope === 'kitchen' || scope === 'billing' || scope === 'waiter')) {
        tasks.push(loadKitchenOrders());
      }

      if (scopes.includes('public-qr') && canLoadQrTables) {
        tasks.push(loadOptionalQrTables());
      } else if (scopes.includes('public-qr')) {
        setQrTables([]);
      }

      if (scopes.includes('alerts') || scopes.includes('waiter')) {
        tasks.push(loadServiceAlerts());
      }

      if (
        selectedTableId
        && (scopes.length === 0 || scopes.some((scope) => scope === 'tables' || scope === 'orders' || scope === 'billing' || scope === 'waiter'))
      ) {
        tasks.push(loadActiveOrder(selectedTableId));
      }

      if (tasks.length === 0) {
        return;
      }

      await Promise.all(tasks);
    } catch (error) {
      setBackendMessage(getErrorMessage(error));
    }
  };

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      setIsLoading(true);
      try {
        await loadTables();
        await loadKitchenOrders();
        if (canLoadQrTables) {
          await loadOptionalQrTables();
        } else if (!cancelled) {
          setQrTables([]);
        }
        await loadServiceAlerts();
      } catch (error) {
        if (!cancelled) {
          if (!hasLoadedRealData) {
            setTables(FALLBACK_TABLES);
            setActiveOrders(Array.from(FALLBACK_ORDERS.values()).filter((order) => order.status !== 'closed'));
            setUsingFallbackData(true);
            setDatabasePath(null);
            setQrTables([]);
            setServiceAlerts([]);
          }
          setBackendMessage(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [canLoadQrTables, session?.id]);

  useEffect(() => {
    if (!selectedTableId) {
      return;
    }

    if (!tables.some((table) => table.id === selectedTableId)) {
      setSelectedTableId(null);
      setSelectedAccountId(null);
      setVisibleAccounts([]);
      setActiveOrder(null);
    }
  }, [selectedTableId, tables]);

  useEffect(() => {
    let cancelled = false;

    const syncSelectedOrder = async () => {
      if (!selectedTableId) {
        setVisibleAccounts([]);
        setActiveOrder(null);
        return;
      }

      try {
        await loadActiveOrder(selectedTableId);
      } catch (error) {
        if (!cancelled) {
          setBackendMessage(getErrorMessage(error));
          if (!hasLoadedRealData) {
            const fallbackTable = FALLBACK_TABLES.find((table) => table.id === selectedTableId);
            const fallbackOrder = fallbackTable?.orderId ? FALLBACK_ORDERS.get(fallbackTable.orderId) ?? null : null;
            setVisibleAccounts(fallbackOrder ? [fallbackOrder] : []);
            setActiveOrder(fallbackOrder);
          }
        }
      }
    };

    void syncSelectedOrder();

    return () => {
      cancelled = true;
    };
  }, [hasLoadedRealData, selectedTableId, usingFallbackData]);

  useEffect(() => {
    if (!selectedAccountId) {
      return;
    }

    if (visibleAccounts.length === 0) {
      setSelectedAccountId(null);
      return;
    }

    if (!visibleAccounts.some((order) => order.id === selectedAccountId)) {
      const fallbackAccount = visibleAccounts[0] ?? null;
      setSelectedAccountId(fallbackAccount?.id ?? null);
      setActiveOrder(fallbackAccount);
    }
  }, [selectedAccountId, visibleAccounts]);

  useEffect(() => {
    return primeMobileAudio();
  }, []);

  useEffect(() => {
    if (usingFallbackData) {
      return;
    }

    const source = subscribeToOperationsEvents((event) => {
      if (session && event.terminalId !== session.terminalId) {
        const feedback = resolveOperationalFeedback(event, session.user.actor);
        if (feedback) {
          notify('info', feedback.message, {
            title: feedback.title,
            duration: 4200,
          });
          void triggerMobileAlertFeedback(feedback.tone);
        }
      }

      void refreshByScopes(event);
    }, {
      client: clientId,
      terminalId,
    });

    source.onerror = () => {
      source.close();
    };

    return () => {
      source.close();
    };
  }, [clientId, notify, selectedTableId, session, terminalId, usingFallbackData]);

  const runMutation = async (operation: () => Promise<string | undefined>, options?: { successTitle?: string; errorTitle?: string; fallbackMessage?: string }) => {
    setIsSyncing(true);
    try {
      const message = (await operation()) ?? options?.fallbackMessage ?? 'Operación completada correctamente.';
      const result = { ok: true, message };
      await triggerMobileAlertFeedback('confirmation');
      notifyResult(result, { successTitle: options?.successTitle ?? 'Operación completada' });
      return result;
    } catch (error) {
      const message = getErrorMessage(error);
      setBackendMessage(message);
      const result = { ok: false, message };
      await triggerMobileAlertFeedback('incoming');
      notifyResult(result, { errorTitle: options?.errorTitle ?? 'Error operativo' });
      return result;
    } finally {
      setIsSyncing(false);
    }
  };

  const value = useMemo<OperationsContextValue>(() => ({
    tables,
    activeOrders,
    visibleAccounts,
    selectedTableId,
    selectedAccountId,
    selectedTable,
    activeOrder,
    databasePath,
    isLoading,
    isSyncing,
    backendMessage,
    usingFallbackData,
    qrTables,
    serviceAlerts,
    selectTable: (tableId) => setSelectedTableId(tableId),
    selectAccount: (orderId) => {
      setSelectedAccountId(orderId);
      if (!orderId) {
        setActiveOrder(null);
        return;
      }
      setActiveOrder(visibleAccounts.find((order) => order.id === orderId) ?? null);
    },
    updateQrTableSettings: async (tableId, input) => runMutation(async () => {
      const response = await updateQrTable(tableId, input);
      setQrTables(response.tables.map((entry) => ({
        table: entry.table,
        settings: entry.settings,
        publicUrl: `${currentOrigin}/${entry.publicPath}`,
      })));
      setBackendMessage(null);
      return response.message;
    }, { successTitle: 'QR actualizado', errorTitle: 'Error QR' }),
    resolveAlert: async (alertId) => runMutation(async () => {
      const response = await resolveServiceAlert(alertId);
      setServiceAlerts(response.alerts);
      setBackendMessage(null);
      return response.message;
    }, { successTitle: 'Alerta resuelta', errorTitle: 'Error de alerta' }),
    createTableRecord: async (input) => {
      setIsSyncing(true);
      try {
        const response = await createTable(input);
        await loadTables();
        setSelectedTableId(response.table.id);
        setBackendMessage(null);
        const result = { ok: true, message: response.message ?? 'Mesa creada correctamente.', tableId: response.table.id };
        notifyResult(result, { successTitle: 'Mesa creada' });
        return result;
      } catch (error) {
        const message = getErrorMessage(error);
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error al crear mesa' });
        return result;
      } finally {
        setIsSyncing(false);
      }
    },
    deleteTableRecord: async (tableId) => runMutation(async () => {
      const response = await deleteTable(tableId);
      await loadTables();
      await loadKitchenOrders();
      if (selectedTableId === tableId) {
        setSelectedTableId(null);
        setSelectedAccountId(null);
        setVisibleAccounts([]);
        setActiveOrder(null);
      }
      setBackendMessage(null);
      return response.message;
    }, { successTitle: 'Mesa eliminada', errorTitle: 'Error al eliminar mesa' }),
    reorderTableLayout: async (orderedIds) => runMutation(async () => {
      const response = await reorderTables(orderedIds);
      await loadTables();
      setBackendMessage(null);
      return response.message;
    }, { successTitle: 'Plano actualizado', errorTitle: 'Error al reordenar mesas', fallbackMessage: 'Orden de mesas actualizado.' }),
    updateTableDetails: async (tableId, input) => runMutation(async () => {
      const response = await updateTable(tableId, input);
      await loadTables();
      if (selectedTableId === tableId) {
        await loadAccountsForTable(tableId);
        setActiveOrder(response.order);
        setSelectedAccountId(response.order?.id ?? null);
      }
      setBackendMessage(null);
      return response.message;
    }, { successTitle: 'Mesa actualizada', errorTitle: 'Error al actualizar mesa' }),
    closeTableOrder: async (tableId) => runMutation(async () => {
      const response = await closeOrderForTable(tableId);
      await loadTables();
      await loadKitchenOrders();
      if (selectedTableId === tableId) {
        setVisibleAccounts([]);
        setSelectedAccountId(null);
        setActiveOrder(response.order);
      }
      setBackendMessage(null);
      return response.message;
    }, { successTitle: 'Mesa liberada', errorTitle: 'Error al cerrar pedido' }),
    openTableService: async (tableId) => runMutation(async () => {
      const table = tables.find((entry) => entry.id === tableId) ?? null;
      const waiter = table?.waiter?.trim() ? table.waiter.trim() : undefined;
      const response = await openOrderForTable(tableId, { waiter, guests: 4 });
      await loadTables();
      await loadKitchenOrders();
      setSelectedTableId(response.table.id);
      await loadAccountsForTable(response.table.id);
      setActiveOrder(response.order);
      setSelectedAccountId(response.order?.id ?? null);
      setBackendMessage(null);
      return response.message;
    }, { successTitle: 'Servicio abierto', errorTitle: 'Error al abrir mesa' }),
    changeTableStatus: async (tableId, status) => runMutation(async () => {
      const response = await setTableStatus(tableId, status);
      await loadTables();
      await loadKitchenOrders();
      if (selectedTableId === tableId) {
        await loadActiveOrder(tableId);
      }
      setBackendMessage(null);
      return response.message;
    }, { successTitle: 'Estado de mesa actualizado', errorTitle: 'Error de estado de mesa' }),
    changeOrderStatus: async (orderId, status) => runMutation(async () => {
      const response = await updateOrderStatus(orderId, status);
      await loadTables();
      await loadKitchenOrders();
      if (activeOrder?.id === orderId) {
        setActiveOrder(response.order);
      }
      if (response.order.tableId) {
        await loadAccountsForTable(response.order.tableId);
      }
      setBackendMessage(null);
      return response.message;
    }, { successTitle: 'Estado de pedido actualizado', errorTitle: 'Error en pedido' }),
    sendActiveOrderToKitchen: async (orderId) => runMutation(async () => {
      const response = await sendOrderToKitchen(orderId);
      setActiveOrder(response.order);
      await loadTables();
      await loadKitchenOrders();
      if (response.order.tableId) {
        await loadAccountsForTable(response.order.tableId);
      }
      setBackendMessage(null);
      return response.message ?? 'Pedido enviado a cocina.';
    }, { successTitle: 'Pedido enviado a cocina', errorTitle: 'Error al enviar a cocina' }),
    addItemToActiveOrder: async (menuItemId) => runMutation(async () => {
      if (!selectedTableId) {
        throw new Error('Selecciona primero una mesa desde el módulo Mesas para poder agregar productos.');
      }

      const workingOrder = activeOrder;

      if (!workingOrder) {
        throw new Error('Antes de cargar productos debes seleccionar la mesa y abrir o confirmar el pedido desde la interfaz de mesas o desde el selector del POS.');
      }

      const response = await addItemToOrder(workingOrder.id, menuItemId);
      setActiveOrder(response.order);
      await loadTables();
      await loadKitchenOrders();
      if (response.order.tableId) {
        await loadAccountsForTable(response.order.tableId);
      }
      setSelectedAccountId(response.order.id);
      setBackendMessage(null);
      return response.message;
    }, { successTitle: 'Producto agregado', errorTitle: 'Error al agregar producto' }),
    addItemToTableOrder: async (tableId, menuItemId) => runMutation(async () => {
      const targetTable = tables.find((entry) => entry.id === tableId) ?? null;
      if (!targetTable) {
        throw new Error('La mesa seleccionada ya no está disponible.');
      }

      const waiter = targetTable.waiter?.trim() ? targetTable.waiter.trim() : undefined;
      const orderResponse = await openOrderForTable(tableId, { waiter, guests: 4 });
      if (!orderResponse.order) {
        throw new Error('No fue posible abrir el pedido para la mesa seleccionada.');
      }

      const itemResponse = await addItemToOrder(orderResponse.order.id, menuItemId);
      await loadTables();
      await loadKitchenOrders();
      setSelectedTableId(tableId);
      await loadAccountsForTable(tableId);
      setActiveOrder(itemResponse.order);
      setSelectedAccountId(itemResponse.order.id);
      setBackendMessage(null);
      return itemResponse.message ?? orderResponse.message;
    }, { successTitle: 'Pedido iniciado', errorTitle: 'Error al crear pedido' }),
    createNewAccountForActiveOrder: async () => {
      if (!activeOrder) {
        const result = { ok: false, message: 'No hay un pedido activo para abrir una nueva cuenta.' };
        notifyResult(result, { errorTitle: 'Cuenta no disponible' });
        return result;
      }

      setIsSyncing(true);
      try {
        const response = await createAdditionalAccount(activeOrder.id);
        await loadTables();
        await loadKitchenOrders();
        if (response.order.tableId) {
          setSelectedTableId(response.order.tableId);
          await loadAccountsForTable(response.order.tableId);
        }
        setActiveOrder(response.order);
        setSelectedAccountId(response.order.id);
        setBackendMessage(null);
        const result = { ok: true, message: response.message ?? 'Nueva cuenta creada correctamente.', orderId: response.order.id };
        notifyResult(result, { successTitle: 'Cuenta creada' });
        return result;
      } catch (error) {
        const message = getErrorMessage(error);
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error al crear cuenta' });
        return result;
      } finally {
        setIsSyncing(false);
      }
    },
    changeActiveOrderItemQuantity: async (itemId, delta) => runMutation(async () => {
      if (!activeOrder) {
        throw new Error('No hay un pedido activo para modificar.');
      }

      const target = activeOrder.items.find((item) => item.id === itemId);
      if (!target) {
        throw new Error('El producto que intentas modificar ya no existe en el pedido activo.');
      }

      const nextQuantity = Math.max(0, target.quantity + delta);
      const response = nextQuantity === 0
        ? await deleteOrderItem(activeOrder.id, itemId)
        : await updateOrderItemQuantity(activeOrder.id, itemId, nextQuantity);

      setActiveOrder(response.order);
      await loadTables();
      await loadKitchenOrders();
      if (response.order.tableId) {
        await loadAccountsForTable(response.order.tableId);
      }
      setBackendMessage(null);
      return nextQuantity === 0 ? 'Producto retirado de la cuenta.' : 'Cantidad del producto actualizada.';
    }, { successTitle: 'Cuenta actualizada', errorTitle: 'Error en producto' }),
    removeItemFromActiveOrder: async (itemId) => runMutation(async () => {
      if (!activeOrder) {
        throw new Error('No hay un pedido activo para modificar.');
      }
      const response = await deleteOrderItem(activeOrder.id, itemId);
      setActiveOrder(response.order);
      await loadTables();
      await loadKitchenOrders();
      if (response.order.tableId) {
        await loadAccountsForTable(response.order.tableId);
      }
      setBackendMessage(null);
      return response.message ?? 'Producto retirado de la cuenta.';
    }, { successTitle: 'Producto retirado', errorTitle: 'Error al retirar producto' }),
    setActiveOrderGuests: async (guests) => runMutation(async () => {
      if (!activeOrder) {
        throw new Error('No hay un pedido activo para actualizar comensales.');
      }
      const response = await updateOrderGuests(activeOrder.id, guests);
      setActiveOrder(response.order);
      await loadTables();
      await loadKitchenOrders();
      if (response.order.tableId) {
        await loadAccountsForTable(response.order.tableId);
      }
      setSelectedAccountId(response.order.id);
      setBackendMessage(null);
      return response.message ?? 'Cantidad de comensales actualizada.';
    }, { successTitle: 'Comensales actualizados', errorTitle: 'Error al actualizar comensales' }),
    applyDiscountToActiveOrder: async (input) => runMutation(async () => {
      if (!activeOrder) {
        throw new Error('No hay una cuenta activa para aplicar descuento.');
      }

      const response = await applyOrderDiscount(activeOrder.id, input);
      setActiveOrder(response.order);
      await loadTables();
      await loadKitchenOrders();
      if (response.order.tableId) {
        await loadAccountsForTable(response.order.tableId);
      }
      setSelectedAccountId(response.order.id);
      setBackendMessage(null);
      return response.message ?? 'Descuento aplicado correctamente.';
    }, { successTitle: 'Descuento aplicado', errorTitle: 'Error al aplicar descuento' }),
    settleActiveOrderPayment: async (tenders) => {
      if (!activeOrder) {
        const result = { ok: false, message: 'No hay una cuenta activa para cobrar.' };
        notifyResult(result, { errorTitle: 'Error al registrar pago' });
        return result;
      }

      if (activeOrder.status !== 'served' || !['payable', 'partially_paid'].includes(activeOrder.billingStatus)) {
        const result = { ok: false, message: 'Solo puedes cobrar pedidos que ya estén marcados como entregados en mesa.' };
        notifyResult(result, { errorTitle: 'Cobro bloqueado' });
        return result;
      }

      setIsSyncing(true);
      try {
        const response = await settleOrderPayment(activeOrder.id, tenders);
        await loadTables();
        await loadKitchenOrders();
        if (response.order.tableId) {
          await loadAccountsForTable(response.order.tableId);
          await loadActiveOrder(response.order.tableId);
        } else {
          setActiveOrder(response.order);
        }
        setBackendMessage(null);
        const result = { ok: true, message: response.message ?? 'Pago registrado correctamente.', order: response.order };
        notifyResult(result, { successTitle: 'Pago registrado' });
        return result;
      } catch (error) {
        const message = getErrorMessage(error);
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error al registrar pago' });
        return result;
      } finally {
        setIsSyncing(false);
      }
    },
    refreshOperations,
  }), [activeOrder, activeOrders, backendMessage, currentOrigin, databasePath, hasLoadedRealData, isLoading, isSyncing, qrTables, selectedAccountId, selectedTable, selectedTableId, serviceAlerts, tables, usingFallbackData, visibleAccounts]);

  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>;
}

export function useOperations() {
  const context = useContext(OperationsContext);
  if (!context) {
    throw new Error('useOperations must be used inside OperationsProvider');
  }
  return context;
}