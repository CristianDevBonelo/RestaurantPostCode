import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { useNotifications } from './notifications';
import { subscribeToOperationsEvents } from './operations-api';
import { formatAlertLocation, getAlertVisualTone, sortOperationalAlerts, triggerMobileAlertFeedback } from './mobile-alerts';
import { resolveOperationalFeedback } from './operations-feedback';
import {
  createWaiterAdditionalAccount,
  createWaiterTableOrder,
  fetchWaiterActiveOrders,
  fetchWaiterAlerts,
  fetchWaiterCatalog,
  fetchWaiterKitchenStatus,
  fetchWaiterOrderDetail,
  fetchWaiterTableDetail,
  fetchWaiterTables,
  markWaiterOrderServed,
  markWaiterAlertRead,
  requestWaiterBilling,
  selectWaiterAccount,
  sendWaiterOrderToKitchen,
  splitWaiterOrder,
  transferWaiterTable,
  type WaiterAlert,
  type WaiterKitchenStatus,
  type WaiterOrderDetail,
  type WaiterSplitInput,
  type WaiterSplitResult,
  type WaiterTable,
  type WaiterTableDetail,
} from './waiter-api';
import type { LocalUser, MenuCategory, MenuItem, PosOrder } from './types';

interface WaiterContextValue {
  tables: WaiterTable[];
  activeOrders: PosOrder[];
  alerts: WaiterAlert[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  transferableWaiters: LocalUser[];
  isLoading: boolean;
  isSyncing: boolean;
  backendMessage: string | null;
  reload: () => Promise<void>;
  submitCartToTable: (tableId: string, items: Array<{ menuItemId: string; quantity: number; notes?: string }>, input?: { guests?: number; notes?: string; sendToKitchen?: boolean }) => Promise<{ ok: boolean; message: string; order?: PosOrder }>;
  getTableDetail: (tableId: string) => Promise<WaiterTableDetail>;
  getOrderDetail: (orderId: string) => Promise<WaiterOrderDetail>;
  getKitchenStatus: (orderId: string) => Promise<WaiterKitchenStatus>;
  transferTable: (tableId: string, targetWaiterId: string) => Promise<{ ok: boolean; message: string }>;
  splitOrder: (orderId: string, input: WaiterSplitInput) => Promise<{ ok: boolean; message: string; result?: WaiterSplitResult }>;
  requestBilling: (orderId: string) => Promise<{ ok: boolean; message: string }>;
  markAlertRead: (alertId: string) => Promise<{ ok: boolean; message: string }>;
  sendToKitchen: (orderId: string) => Promise<{ ok: boolean; message: string }>;
  markOrderServed: (orderId: string) => Promise<{ ok: boolean; message: string; order?: PosOrder }>;
  createAdditionalAccount: (orderId: string) => Promise<{ ok: boolean; message: string; order?: PosOrder }>;
  activateAccount: (orderId: string, accountId: string) => Promise<{ ok: boolean; message: string; order?: PosOrder }>;
}

const WaiterContext = createContext<WaiterContextValue | null>(null);

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return 'No se pudo sincronizar el cliente de mesero con la API local.';
}

export function WaiterProvider({ children }: { children: ReactNode }) {
  const { session, users } = useAuth();
  const { notify, notifyResult } = useNotifications();
  const [tables, setTables] = useState<WaiterTable[]>([]);
  const [activeOrders, setActiveOrders] = useState<PosOrder[]>([]);
  const [alerts, setAlerts] = useState<WaiterAlert[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [backendMessage, setBackendMessage] = useState<string | null>(null);
  const knownAlertIdsRef = useRef<Set<string>>(new Set());
  const hasHydratedAlertsRef = useRef(false);

  const canUseWaiterClient = session?.user.actor === 'administrador' || session?.user.actor === 'mesero';

  const reload = async () => {
    if (!session || !canUseWaiterClient) {
      setTables([]);
      setActiveOrders([]);
      setAlerts([]);
      return;
    }

    setIsLoading(true);
    try {
      const [tablesResponse, catalogResponse, activeOrdersResponse, alertsResponse] = await Promise.all([
        fetchWaiterTables(),
        fetchWaiterCatalog(),
        fetchWaiterActiveOrders(),
        fetchWaiterAlerts(),
      ]);
      setTables(tablesResponse.tables);
      setCategories(catalogResponse.categories);
      setMenuItems(catalogResponse.menuItems);
      setActiveOrders(activeOrdersResponse.orders);
      setAlerts(alertsResponse.alerts);
      setBackendMessage(null);
    } catch (error) {
      setBackendMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, [canUseWaiterClient, session?.id]);

  useEffect(() => {
    if (!session || !canUseWaiterClient) {
      return undefined;
    }

    const source = subscribeToOperationsEvents((event) => {
      if (event.terminalId !== session.terminalId) {
        const feedback = resolveOperationalFeedback(event, session.user.actor);
        if (feedback) {
          notify('info', feedback.message, {
            title: feedback.title,
            duration: 4200,
          });
          void triggerMobileAlertFeedback(feedback.tone);
        }
      }

      const scopes = event.scopes ?? [];
      if (scopes.length === 0 || scopes.some((scope) => scope === 'waiter' || scope === 'tables' || scope === 'orders' || scope === 'alerts' || scope === 'kitchen')) {
        void reload();
      }
    }, {
      client: 'waiter-apk',
      actor: session.user.actor,
      terminalId: session.terminalId,
    });

    source.onerror = () => {
      source.close();
    };

    return () => {
      source.close();
    };
  }, [canUseWaiterClient, notify, session?.id]);

  useEffect(() => {
    if (!session || !canUseWaiterClient) {
      hasHydratedAlertsRef.current = false;
      knownAlertIdsRef.current = new Set();
      return;
    }

    const openAlerts = sortOperationalAlerts(alerts.filter((alert) => alert.status === 'open'));
    const nextIds = new Set(openAlerts.map((alert) => alert.id));

    if (!hasHydratedAlertsRef.current) {
      hasHydratedAlertsRef.current = true;
      knownAlertIdsRef.current = nextIds;
      return;
    }

    const newAlerts = openAlerts.filter((alert) => !knownAlertIdsRef.current.has(alert.id));
    knownAlertIdsRef.current = nextIds;

    if (newAlerts.length === 0) {
      return;
    }

    const leadAlert = newAlerts[0];
    const tone = getAlertVisualTone(leadAlert);
    notify('info', newAlerts.length === 1 ? leadAlert.message : `${newAlerts.length} alertas operativas nuevas esperan atención.`, {
      title: `${tone.label} · ${formatAlertLocation(leadAlert)}`,
      duration: 4200,
    });
    void triggerMobileAlertFeedback('incoming');
  }, [alerts, canUseWaiterClient, notify, session]);

  const runMutation = async <T,>(operation: () => Promise<T>, resolveMessage: (result: T) => string, afterReload = true) => {
    setIsSyncing(true);
    try {
      const result = await operation();
      if (afterReload) {
        await reload();
      }
      setBackendMessage(null);
      const outcome = { ok: true, message: resolveMessage(result), result };
      await triggerMobileAlertFeedback('confirmation');
      notifyResult(outcome, { successTitle: 'Acción de mesero completada' });
      return outcome;
    } catch (error) {
      const message = getErrorMessage(error);
      setBackendMessage(message);
      const outcome = { ok: false, message, result: undefined as T | undefined };
      await triggerMobileAlertFeedback('incoming');
      notifyResult(outcome, { errorTitle: 'Error en cliente de mesero' });
      return outcome;
    } finally {
      setIsSyncing(false);
    }
  };

  const transferableWaiters = useMemo(() => users.filter((user) => user.actor === 'mesero' && user.status === 'active'), [users]);

  const value = useMemo<WaiterContextValue>(() => ({
    tables,
    activeOrders,
    alerts,
    categories,
    menuItems,
    transferableWaiters,
    isLoading,
    isSyncing,
    backendMessage,
    reload,
    submitCartToTable: async (tableId, items, input) => {
      const mutation = await runMutation(
        () => createWaiterTableOrder(tableId, { items, guests: input?.guests, notes: input?.notes }),
        (result) => result.message ?? 'Pedido actualizado desde el cliente de mesero.',
        false,
      );
      if (!mutation.ok || !mutation.result) {
        return { ok: false, message: mutation.message };
      }

      if (input?.sendToKitchen) {
        const sendResult = await runMutation(
          () => sendWaiterOrderToKitchen(mutation.result.order.id),
          (result) => result.message ?? 'Pedido enviado a cocina.',
          false,
        );
        await reload();
        if (!sendResult.ok) {
          return { ok: false, message: sendResult.message, order: mutation.result.order };
        }
        return { ok: true, message: sendResult.message, order: mutation.result.order };
      }

      await reload();
      return { ok: true, message: mutation.message, order: mutation.result.order };
    },
    getTableDetail: async (tableId) => fetchWaiterTableDetail(tableId),
    getOrderDetail: async (orderId) => fetchWaiterOrderDetail(orderId),
    getKitchenStatus: async (orderId) => fetchWaiterKitchenStatus(orderId),
    transferTable: async (tableId, targetWaiterId) => {
      const mutation = await runMutation(
        () => transferWaiterTable(tableId, targetWaiterId),
        (result) => result.message ?? 'Mesa transferida correctamente.',
      );
      return { ok: mutation.ok, message: mutation.message };
    },
    splitOrder: async (orderId, input) => {
      const mutation = await runMutation(
        () => splitWaiterOrder(orderId, input),
        (result) => result.message ?? 'Cuenta dividida correctamente.',
      );
      return { ok: mutation.ok, message: mutation.message, result: mutation.result };
    },
    requestBilling: async (orderId) => {
      const mutation = await runMutation(
        () => requestWaiterBilling(orderId),
        (result) => result.message ?? 'Solicitud de cobro enviada.',
      );
      return { ok: mutation.ok, message: mutation.message };
    },
    markAlertRead: async (alertId) => {
      const mutation = await runMutation(
        () => markWaiterAlertRead(alertId),
        (result) => result.message ?? 'Alerta marcada como atendida.',
      );
      return { ok: mutation.ok, message: mutation.message };
    },
    sendToKitchen: async (orderId) => {
      const mutation = await runMutation(
        () => sendWaiterOrderToKitchen(orderId),
        (result) => result.message ?? 'Pedido enviado a cocina.',
      );
      return { ok: mutation.ok, message: mutation.message };
    },
    markOrderServed: async (orderId) => {
      const mutation = await runMutation(
        () => markWaiterOrderServed(orderId),
        (result) => result.message ?? 'Pedido marcado como entregado en mesa.',
      );
      return { ok: mutation.ok, message: mutation.message, order: mutation.result?.order };
    },
    createAdditionalAccount: async (orderId) => {
      const mutation = await runMutation(
        () => createWaiterAdditionalAccount(orderId),
        (result) => result.message ?? 'Nueva cuenta creada correctamente.',
      );
      return { ok: mutation.ok, message: mutation.message, order: mutation.result?.order };
    },
    activateAccount: async (orderId, accountId) => {
      const mutation = await runMutation(
        () => selectWaiterAccount(orderId, accountId),
        (result) => result.message ?? 'Cuenta seleccionada correctamente.',
      );
      return { ok: mutation.ok, message: mutation.message, order: mutation.result?.order };
    },
  }), [activeOrders, alerts, backendMessage, categories, isLoading, isSyncing, menuItems, reload, tables, transferableWaiters]);

  return <WaiterContext.Provider value={value}>{children}</WaiterContext.Provider>;
}

export function useWaiter() {
  const context = useContext(WaiterContext);
  if (!context) {
    throw new Error('useWaiter must be used inside WaiterProvider');
  }

  return context;
}
