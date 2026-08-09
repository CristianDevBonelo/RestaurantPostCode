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
  updateTable,
  updateQrTable,
  updateOrderStatus,
  updateOrderGuests,
  updateOrderItemQuantity,
} from './operations-api';
import { getTerminalId, resolveTerminalStorageKey } from './terminal-id';
import type { OperationsEventMessage, PosOrder, PosOrderItem, QrEntryMode, ServiceAlert, Table, TableLocationType, TableQrConfiguration, TableStatus } from './types';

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
  addItemToActiveOrder: (menuItemId: string) => Promise<{ ok: boolean; message: string }>;
  addItemToTableOrder: (tableId: string, menuItemId: string) => Promise<{ ok: boolean; message: string }>;
  createNewAccountForActiveOrder: () => Promise<{ ok: boolean; message: string; orderId?: string }>;
  applyDiscountToActiveOrder: (input: { discountCode?: string; discountType: 'percent' | 'fixed'; discountValue: number }) => Promise<{ ok: boolean; message: string }>;
  settleActiveOrderPayment: () => Promise<{ ok: boolean; message: string }>;
  changeActiveOrderItemQuantity: (itemId: string, delta: number) => Promise<{ ok: boolean; message: string }>;
  removeItemFromActiveOrder: (itemId: string) => Promise<{ ok: boolean; message: string }>;
  setActiveOrderGuests: (guests: number) => Promise<{ ok: boolean; message: string }>;
  refreshOperations: () => Promise<void>;
}

const OperationsContext = createContext<OperationsContextValue | null>(null);

function mapFallbackOrder() {
  const byId = new Map(
    SAMPLE_ORDERS.map((order) => [
      order.id,
      (() => {
        const derivedStatus = order.status === 'pending'
          ? 'open'
          : order.status === 'preparing'
            ? 'preparing'
            : order.status === 'ready'
              ? 'ready'
              : 'served';

        return {
          id: order.id,
          number: order.number,
          tableId: order.tableId,
          tableNumber: order.tableNumber,
          waiter: order.waiter,
          guests: order.guests,
          notes: order.notes,
          status: derivedStatus,
          billingStatus: derivedStatus === 'served' ? 'payable' : 'in_progress',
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
        } satisfies PosOrder;
      })(),
    ]),
  );

  for (const order of byId.values()) {
    order.total = order.subtotal + order.vat + order.serving + order.flatTotal;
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
  const [tables, setTables] = useState<Table[]>(FALLBACK_TABLES);
  const [activeOrders, setActiveOrders] = useState<PosOrder[]>(Array.from(FALLBACK_ORDERS.values()).filter((order) => order.status !== 'closed'));
  const [visibleAccounts, setVisibleAccounts] = useState<PosOrder[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<PosOrder | null>(null);
  const [databasePath, setDatabasePath] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [backendMessage, setBackendMessage] = useState<string | null>(null);
  const [usingFallbackData, setUsingFallbackData] = useState(false);
  const [qrTables, setQrTables] = useState<TableQrConfiguration[]>([]);
  const [serviceAlerts, setServiceAlerts] = useState<ServiceAlert[]>([]);

  const selectedTable = useMemo(() => tables.find((table) => table.id === selectedTableId) ?? null, [selectedTableId, tables]);
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:8443';

  const loadTables = async () => {
    const response = await fetchTables();
    setTables(response.tables);
    setDatabasePath(response.storage?.databasePath ?? null);
    setBackendMessage(null);
    setUsingFallbackData(false);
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
      await loadQrTables();
      await loadServiceAlerts();
      await loadActiveOrder(selectedTableId);
    } catch (error) {
      setTables(FALLBACK_TABLES);
      setActiveOrders(Array.from(FALLBACK_ORDERS.values()).filter((order) => order.status !== 'closed'));
      setDatabasePath(null);
      setUsingFallbackData(true);
      setQrTables([]);
      setServiceAlerts([]);
      setBackendMessage(getErrorMessage(error));
      if (selectedTableId) {
        const fallbackTable = FALLBACK_TABLES.find((table) => table.id === selectedTableId);
        const fallbackOrder = fallbackTable?.orderId ? FALLBACK_ORDERS.get(fallbackTable.orderId) ?? null : null;
        setVisibleAccounts(fallbackOrder ? [fallbackOrder] : []);
        setActiveOrder(fallbackOrder);
      } else {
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

      if (scopes.includes('public-qr')) {
        tasks.push(loadQrTables());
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
        await loadQrTables();
        await loadServiceAlerts();
      } catch (error) {
        if (!cancelled) {
          setTables(FALLBACK_TABLES);
          setActiveOrders(Array.from(FALLBACK_ORDERS.values()).filter((order) => order.status !== 'closed'));
          setUsingFallbackData(true);
          setDatabasePath(null);
          setQrTables([]);
          setServiceAlerts([]);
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
  }, []);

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
          const fallbackTable = FALLBACK_TABLES.find((table) => table.id === selectedTableId);
          const fallbackOrder = fallbackTable?.orderId ? FALLBACK_ORDERS.get(fallbackTable.orderId) ?? null : null;
          setVisibleAccounts(fallbackOrder ? [fallbackOrder] : []);
          setActiveOrder(fallbackOrder);
        }
      }
    };

    void syncSelectedOrder();

    return () => {
      cancelled = true;
    };
  }, [selectedTableId, usingFallbackData]);

  useEffect(() => {
    if (usingFallbackData) {
      return;
    }

    const source = subscribeToOperationsEvents((event) => {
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
  }, [clientId, selectedTableId, terminalId, usingFallbackData]);

  const runMutation = async (operation: () => Promise<void>) => {
    setIsSyncing(true);
    try {
      await operation();
      return { ok: true, message: 'Operación completada correctamente.' };
    } catch (error) {
      const message = getErrorMessage(error);
      setBackendMessage(message);
      return { ok: false, message };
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
    }),
    resolveAlert: async (alertId) => runMutation(async () => {
      const response = await resolveServiceAlert(alertId);
      setServiceAlerts(response.alerts);
      setBackendMessage(null);
    }),
    createTableRecord: async (input) => {
      setIsSyncing(true);
      try {
        const response = await createTable(input);
        await loadTables();
        setSelectedTableId(response.table.id);
        setBackendMessage(null);
        return { ok: true, message: response.message ?? 'Mesa creada correctamente.', tableId: response.table.id };
      } catch (error) {
        const message = getErrorMessage(error);
        setBackendMessage(message);
        return { ok: false, message };
      } finally {
        setIsSyncing(false);
      }
    },
    deleteTableRecord: async (tableId) => runMutation(async () => {
      await deleteTable(tableId);
      await loadTables();
      await loadKitchenOrders();
      if (selectedTableId === tableId) {
        setSelectedTableId(null);
        setSelectedAccountId(null);
        setVisibleAccounts([]);
        setActiveOrder(null);
      }
      setBackendMessage(null);
    }),
    reorderTableLayout: async (orderedIds) => runMutation(async () => {
      await reorderTables(orderedIds);
      await loadTables();
      setBackendMessage(null);
    }),
    updateTableDetails: async (tableId, input) => runMutation(async () => {
      const response = await updateTable(tableId, input);
      await loadTables();
      if (selectedTableId === tableId) {
        await loadAccountsForTable(tableId);
        setActiveOrder(response.order);
        setSelectedAccountId(response.order?.id ?? null);
      }
      setBackendMessage(null);
    }),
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
    }),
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
    }),
    changeTableStatus: async (tableId, status) => runMutation(async () => {
      await setTableStatus(tableId, status);
      await loadTables();
      await loadKitchenOrders();
      if (selectedTableId === tableId) {
        await loadActiveOrder(tableId);
      }
      setBackendMessage(null);
    }),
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
    }),
    addItemToActiveOrder: async (menuItemId) => runMutation(async () => {
      if (!selectedTableId) {
        throw new Error('Selecciona primero una mesa desde el módulo Mesas para poder agregar productos.');
      }

      let workingOrder = activeOrder;
      if (!workingOrder) {
        const waiter = selectedTable?.waiter?.trim() ? selectedTable.waiter.trim() : undefined;
        const openResponse = await openOrderForTable(selectedTableId, { waiter, guests: 4 });
        workingOrder = openResponse.order;
      }

      if (!workingOrder) {
        throw new Error('No fue posible obtener el pedido activo de la mesa seleccionada.');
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
    }),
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
    }),
    createNewAccountForActiveOrder: async () => {
      if (!activeOrder) {
        return { ok: false, message: 'No hay un pedido activo para abrir una nueva cuenta.' };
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
        return { ok: true, message: response.message ?? 'Nueva cuenta creada correctamente.', orderId: response.order.id };
      } catch (error) {
        const message = getErrorMessage(error);
        setBackendMessage(message);
        return { ok: false, message };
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
    }),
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
    }),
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
    }),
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
    }),
    settleActiveOrderPayment: async () => runMutation(async () => {
      if (!activeOrder) {
        throw new Error('No hay una cuenta activa para cobrar.');
      }

      const response = await settleOrderPayment(activeOrder.id);
      await loadTables();
      await loadKitchenOrders();
      if (response.order.tableId) {
        await loadAccountsForTable(response.order.tableId);
        await loadActiveOrder(response.order.tableId);
      } else {
        setActiveOrder(response.order);
      }
      setBackendMessage(null);
    }),
    refreshOperations,
  }), [activeOrder, activeOrders, backendMessage, currentOrigin, databasePath, isLoading, isSyncing, qrTables, selectedAccountId, selectedTable, selectedTableId, serviceAlerts, tables, usingFallbackData, visibleAccounts]);

  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>;
}

export function useOperations() {
  const context = useContext(OperationsContext);
  if (!context) {
    throw new Error('useOperations must be used inside OperationsProvider');
  }
  return context;
}