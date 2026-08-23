import { useEffect, useMemo, useState } from 'react';
import { Card, Button, Input, Toggle, Select, Divider, Modal, Badge } from '../components/ui';
import { IconUser, IconSettings, IconBell, IconPercent, IconUsers, IconPlus, IconCheck, IconX, IconChevronUp, IconChevronDown, IconWarning, IconQR } from '../components/Icons';
import { CURRENCY_CODE, CURRENCY_LABEL, formatCurrency } from '../currency';
import { useAuth } from '../auth';
import { useMenu } from '../menu';
import { useNavigation } from '../navigation';
import { useOperationalSettings } from '../operational-settings';
import { useOperations } from '../operations';
import type { LocalUser, MenuCategory, MenuItem, OperationalActor, PermissionKey, QrEntryMode, Screen } from '../types';
import { createDefaultUiScaleConfig, readUiScaleConfig, saveUiScaleConfig, type UiScaleConfig } from '../ui-scale';
import { NOTIFICATION_SOUND_OPTIONS, playConfiguredNotificationSound, readNotificationSoundConfig, saveNotificationSoundConfig, type NotificationSoundConfig, type NotificationSoundId, type NotificationSoundMode } from '../notification-sounds';
import QRCode from 'react-qr-code';

interface SettingSection { id: string; label: string; icon: React.ReactNode; }
const SECTIONS: SettingSection[] = [
  { id: 'general',       label: 'General',       icon: <IconSettings size={16} /> },
  { id: 'menu',          label: 'Menú y platos', icon: <IconPlus size={16} /> },
  { id: 'staff',         label: 'Personal y roles',  icon: <IconUsers size={16} /> },
  { id: 'qr',            label: 'QR y autoservicio', icon: <IconQR size={16} /> },
  { id: 'pricing',       label: 'Precios e impuestos',  icon: <IconPercent size={16} /> },
  { id: 'notifications', label: 'Notificaciones',  icon: <IconBell size={16} /> },
  { id: 'account',       label: 'Cuenta',        icon: <IconUser size={16} /> },
];

const QR_MODE_OPTIONS = [
  { value: 'menu', label: 'Menú del día' },
  { value: 'waiter', label: 'Atención rápida' },
  { value: 'account', label: 'Revisar cuenta' },
];

const DEFAULT_ROLE_PERMISSIONS: PermissionKey[] = ['screen.mobile', 'order.create', 'order.edit'];
const STAFF_STATUS_OPTIONS = [{ value: 'active', label: 'Activo' }, { value: 'blocked', label: 'Bloqueado' }];
const STAFF_FILTER_STATUS_OPTIONS = [{ value: 'all', label: 'Todos los estados' }, ...STAFF_STATUS_OPTIONS];
const ACTOR_OPTIONS = [
  { value: 'administrador', label: 'Administrador' },
  { value: 'cajero', label: 'Cajero' },
  { value: 'mesero', label: 'Mesero' },
  { value: 'cocina', label: 'Cocina' },
  { value: 'contador', label: 'Contador' },
];

const UI_SCALE_SCREEN_OPTIONS: Array<{ id: Screen; label: string }> = [
  { id: 'pos', label: 'POS y cobro' },
  { id: 'tables', label: 'Mesas' },
  { id: 'kitchen', label: 'Cocina' },
  { id: 'reports', label: 'Reportes' },
  { id: 'settings', label: 'Configuración' },
  { id: 'mobile', label: 'Mesero móvil' },
  { id: 'design-system', label: 'Sistema de diseño' },
];

const PERMISSION_META: Record<PermissionKey, { label: string; description: string; area: string }> = {
  'screen.pos': { label: 'Ver POS', description: 'Abre la operación principal de ventas y cuentas.', area: 'Pantallas' },
  'screen.tables': { label: 'Ver mesas', description: 'Permite entrar al mapa y detalle de mesas.', area: 'Pantallas' },
  'screen.kitchen': { label: 'Ver cocina', description: 'Habilita el tablero de producción y pedidos.', area: 'Pantallas' },
  'screen.reports': { label: 'Ver reportes', description: 'Muestra análisis operativos y resúmenes.', area: 'Pantallas' },
  'screen.settings': { label: 'Ver configuración', description: 'Permite entrar al módulo administrativo.', area: 'Pantallas' },
  'screen.design-system': { label: 'Ver sistema de diseño', description: 'Acceso a la pantalla de referencia visual.', area: 'Pantallas' },
  'screen.mobile': { label: 'Ver mesero móvil', description: 'Permite usar la vista móvil de operación.', area: 'Pantallas' },
  'order.create': { label: 'Crear pedidos', description: 'Registrar pedidos nuevos desde POS o móvil.', area: 'Pedidos' },
  'order.edit': { label: 'Editar pedidos', description: 'Modificar productos, notas y datos del pedido.', area: 'Pedidos' },
  'order.discount': { label: 'Aplicar descuentos', description: 'Autoriza promociones y descuentos manuales.', area: 'Pedidos' },
  'order.pay': { label: 'Cobrar pedidos', description: 'Permite registrar pagos y liquidar cuentas.', area: 'Pedidos' },
  'order.close': { label: 'Cerrar pedidos', description: 'Marca la operación como finalizada.', area: 'Pedidos' },
  'order.split-account': { label: 'Dividir cuentas', description: 'Habilita separar consumos por cuentas.', area: 'Pedidos' },
  'table.open': { label: 'Abrir mesas', description: 'Inicia atención en una mesa disponible.', area: 'Mesas' },
  'table.update': { label: 'Actualizar mesas', description: 'Permite cambiar datos de la mesa en servicio.', area: 'Mesas' },
  'table.status': { label: 'Cambiar estado de mesas', description: 'Actualiza disponibilidad, reserva o limpieza.', area: 'Mesas' },
  'table.create': { label: 'Crear mesas', description: 'Da de alta nuevas mesas o ubicaciones.', area: 'Mesas' },
  'table.delete': { label: 'Eliminar mesas', description: 'Retira mesas del plano operativo.', area: 'Mesas' },
  'table.reorder': { label: 'Reordenar mesas', description: 'Ajusta el orden visual y operativo.', area: 'Mesas' },
  'kitchen.advance': { label: 'Avanzar estado en cocina', description: 'Cambia pedidos entre preparación, listo y entregado.', area: 'Cocina' },
  'reports.view': { label: 'Consultar reportes', description: 'Accede a resúmenes de ventas y operación.', area: 'Administración' },
  'settings.manage': { label: 'Gestionar configuración', description: 'Modifica parámetros operativos del sistema.', area: 'Administración' },
  'catalog.manage': { label: 'Gestionar catálogo', description: 'Administra categorías, platos e imágenes.', area: 'Administración' },
  'staff.manage': { label: 'Gestionar personal', description: 'Crea, edita y organiza usuarios y roles.', area: 'Administración' },
};

function createEmptyUserDraft(defaultRoleId = '') {
  return { id: '', name: '', email: '', roleId: defaultRoleId, pin: '', shiftLabel: '', status: 'active' as const };
}

function buildUserDraftFromMember(member: LocalUser) {
  return {
    id: member.id,
    name: member.name,
    email: member.email,
    roleId: member.roleId,
    pin: '',
    shiftLabel: member.shiftLabel ?? '',
    status: member.status,
  };
}

function toInitials(name: string) {
  return name.split(' ').filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

export default function SettingsScreen() {
  const { setScreen } = useNavigation();
  const { session, users, roles, can, signOut, createRole, createUser, updateUser } = useAuth();
  const { menuItems, categories, databasePath, isLoading, isSyncing, backendMessage, usingFallbackData, createEmptyDraft, createDraftFromItem, saveDraft, addCategory, updateCategory, removeCategory, reorderCategories, reorderItems, deleteItem, resetMenu } = useMenu();
  const { settings, isLoading: isLoadingSettings, isSaving: isSavingSettings, backendMessage: settingsBackendMessage, usingFallbackData: usingFallbackSettings, saveSettings } = useOperationalSettings();
  const { qrTables, activeOrders, serviceAlerts, updateQrTableSettings, resolveAlert, selectTable, selectAccount, isSyncing: isSyncingOperations } = useOperations();
  const [activeSection, setActiveSection] = useState('general');
  const [notificationsCenterOpen, setNotificationsCenterOpen] = useState(false);
  const [restaurantName, setRestaurantName] = useState('Ristorante Bella Italia');
  const [currency, setCurrency] = useState(CURRENCY_CODE);
  const [vatRate, setVatRate] = useState('0');
  const [servingFee, setServingFee] = useState('10');
  const [flatFee, setFlatFee] = useState('5');
  const [notifications, setNotifications] = useState({ kitchen: true, orders: true, payments: false, reports: true });
  const [autoClose, setAutoClose] = useState(false);
  const [printReceipts, setPrintReceipts] = useState(true);
  const [uiScaleConfig, setUiScaleConfig] = useState<UiScaleConfig>(readUiScaleConfig);
  const [uiScaleMessage, setUiScaleMessage] = useState('Escala recomendada: 90% a 95%. Puedes bajar hasta 70% si la pantalla es reducida.');
  const [notificationSoundConfig, setNotificationSoundConfig] = useState<NotificationSoundConfig>(readNotificationSoundConfig);
  const [notificationSoundMessage, setNotificationSoundMessage] = useState('Define si todos los roles comparten el mismo sonido o si cada rol tiene una alerta distinta.');
  const [menuDraft, setMenuDraft] = useState(createEmptyDraft());
  const [menuMessage, setMenuMessage] = useState('Administra aquí el catálogo SQLite local del menú.');
  const [categoryDraft, setCategoryDraft] = useState({ id: '', label: '', emoji: '🍽️' });
  const [settingsMessage, setSettingsMessage] = useState('La configuración operativa se guarda en SQLite local y aplica a pedidos nuevos.');
  const [staffMessage, setStaffMessage] = useState('Gestiona el personal, sus roles y sus PIN desde SQLite local.');
  const [roleDraft, setRoleDraft] = useState({ name: '', actor: 'mesero' as OperationalActor, permissions: DEFAULT_ROLE_PERMISSIONS });
  const [userDraft, setUserDraft] = useState(createEmptyUserDraft());
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [staffFormMessage, setStaffFormMessage] = useState('');
  const [staffFieldErrors, setStaffFieldErrors] = useState<Partial<Record<'name' | 'email' | 'roleId' | 'pin' | 'shiftLabel', string>>>({});
  const [roleFormMessage, setRoleFormMessage] = useState('');
  const [roleFieldErrors, setRoleFieldErrors] = useState<Partial<Record<'name' | 'permissions', string>>>({});
  const [showRoleConfigurator, setShowRoleConfigurator] = useState(false);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffRoleFilter, setStaffRoleFilter] = useState('all');
  const [staffStatusFilter, setStaffStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [selectedQrTableId, setSelectedQrTableId] = useState('');
  const [qrSettingsMessage, setQrSettingsMessage] = useState('Configura cada mesa para autoservicio, atención y revisión de cuenta con su propio QR.');
  const [qrDraft, setQrDraft] = useState({
    enabled: true,
    defaultMode: 'menu' as QrEntryMode,
    allowCallWaiter: true,
    allowViewAccount: true,
    allowSelfOrder: true,
    welcomeTitle: 'Bienvenido',
    welcomeMessage: 'Escanea, revisa el menú del día y pide desde tu mesa.',
  });
  const canManageSettings = can('settings.manage');
  const canManageCatalog = can('catalog.manage');
  const canManageStaff = can('staff.manage');

  const permissionOptions: PermissionKey[] = ['screen.pos', 'screen.tables', 'screen.kitchen', 'screen.reports', 'screen.settings', 'screen.design-system', 'screen.mobile', 'order.create', 'order.edit', 'order.discount', 'order.pay', 'order.close', 'order.split-account', 'table.open', 'table.update', 'table.status', 'table.create', 'table.delete', 'table.reorder', 'kitchen.advance', 'reports.view', 'settings.manage', 'catalog.manage', 'staff.manage'];
  const roleOptions = useMemo(() => roles.map((role) => ({ value: role.id, label: `${role.name} · ${role.actor}` })), [roles]);
  const selectedRole = useMemo(() => roles.find((role) => role.id === userDraft.roleId) ?? null, [roles, userDraft.roleId]);
  const selectedRolePermissions = useMemo(() => {
    if (!selectedRole) {
      return [] as Array<{ area: string; items: Array<{ key: PermissionKey; label: string; description: string; enabled: boolean }> }>;
    }

    const grouped = permissionOptions.reduce<Record<string, Array<{ key: PermissionKey; label: string; description: string; enabled: boolean }>>>((acc, permission) => {
      const meta = PERMISSION_META[permission];
      const area = meta.area;
      if (!acc[area]) {
        acc[area] = [];
      }
      acc[area].push({ key: permission, label: meta.label, description: meta.description, enabled: selectedRole.permissions.includes(permission) });
      return acc;
    }, {});

    return Object.entries(grouped).map(([area, items]) => ({ area, items }));
  }, [permissionOptions, selectedRole]);
  const activeUsersCount = useMemo(() => users.filter((member) => member.status === 'active').length, [users]);
  const filteredUsers = useMemo(() => {
    const normalizedSearch = staffSearch.trim().toLowerCase();

    return users.filter((member) => {
      const matchesSearch = !normalizedSearch
        || member.name.toLowerCase().includes(normalizedSearch)
        || member.email.toLowerCase().includes(normalizedSearch)
        || member.roleName.toLowerCase().includes(normalizedSearch)
        || (member.shiftLabel ?? '').toLowerCase().includes(normalizedSearch);
      const matchesRole = staffRoleFilter === 'all' || member.roleId === staffRoleFilter;
      const matchesStatus = staffStatusFilter === 'all' || member.status === staffStatusFilter;
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [staffRoleFilter, staffSearch, staffStatusFilter, users]);
  const enabledPermissionCount = useMemo(() => selectedRolePermissions.reduce((total, group) => total + group.items.filter((item) => item.enabled).length, 0), [selectedRolePermissions]);
  const disabledPermissionCount = useMemo(() => selectedRolePermissions.reduce((total, group) => total + group.items.filter((item) => !item.enabled).length, 0), [selectedRolePermissions]);
  const selectedQrTable = useMemo(() => qrTables.find((entry) => entry.table.id === selectedQrTableId) ?? qrTables[0] ?? null, [qrTables, selectedQrTableId]);
  const readyOrders = useMemo(() => activeOrders.filter((order) => order.status === 'ready'), [activeOrders]);
  const payableOrders = useMemo(() => activeOrders.filter((order) => order.billingStatus === 'payable'), [activeOrders]);
  const notificationsTotal = serviceAlerts.length + readyOrders.length + payableOrders.length;

  const handleUiScaleChange = (screenId: Screen, value: string) => {
    const parsed = Number.parseInt(value, 10);
    const safeValue = Number.isFinite(parsed) ? Math.min(110, Math.max(70, parsed)) : 95;
    setUiScaleConfig((prev) => ({ ...prev, [screenId]: safeValue }));
  };

  const handleSaveUiScale = () => {
    saveUiScaleConfig(uiScaleConfig);
    setUiScaleMessage('Escala guardada. Se aplica de inmediato según la pantalla activa.');
  };

  const handleResetUiScale = () => {
    const defaults = createDefaultUiScaleConfig();
    setUiScaleConfig(defaults);
    saveUiScaleConfig(defaults);
    setUiScaleMessage('Escala restablecida a 95% en todas las pantallas.');
  };

  const updateNotificationSoundConfig = (updater: (current: NotificationSoundConfig) => NotificationSoundConfig) => {
    setNotificationSoundConfig((current) => updater(current));
    setNotificationSoundMessage('Hay cambios de sonido pendientes por guardar.');
  };

  const handleSaveNotificationSounds = () => {
    saveNotificationSoundConfig(notificationSoundConfig);
    setNotificationSoundMessage('Sonidos de notificación guardados y aplicados.');
  };

  const handleTestNotificationSound = (actor: OperationalActor, sound?: NotificationSoundId) => {
    void playConfiguredNotificationSound({ actor, sound, dedupeKey: `test-${actor}-${Date.now()}` });
  };

  useEffect(() => {
    if (!selectedQrTableId && qrTables[0]?.table.id) {
      setSelectedQrTableId(qrTables[0].table.id);
    }
  }, [qrTables, selectedQrTableId]);

  useEffect(() => {
    if (!selectedQrTable) {
      return;
    }

    setQrDraft({
      enabled: selectedQrTable.settings.enabled,
      defaultMode: selectedQrTable.settings.defaultMode,
      allowCallWaiter: selectedQrTable.settings.allowCallWaiter,
      allowViewAccount: selectedQrTable.settings.allowViewAccount,
      allowSelfOrder: selectedQrTable.settings.allowSelfOrder,
      welcomeTitle: selectedQrTable.settings.welcomeTitle,
      welcomeMessage: selectedQrTable.settings.welcomeMessage,
    });
  }, [selectedQrTable]);

  useEffect(() => {
    if (!userDraft.roleId && roles[0]?.id) {
      setUserDraft((prev) => ({ ...prev, roleId: roles[0].id }));
    }
  }, [roles, userDraft.roleId]);

  useEffect(() => {
    setRestaurantName(settings.restaurantName);
    setCurrency(settings.currencyCode);
    setVatRate(String(Math.round(settings.vatRate * 100)));
    setServingFee(String(Math.round(settings.servingFeeRate * 100)));
    setFlatFee(String(Math.round(settings.flatFeePerGuest)));
    setAutoClose(settings.autoCloseAccounts);
    setPrintReceipts(settings.printReceipts);
  }, [settings]);

  useEffect(() => {
    if (categories.length === 0) {
      return;
    }

    setMenuDraft((prev) => {
      if (prev.id) {
        return prev;
      }

      const hasValidCategory = categories.some((category) => category.id === prev.category);
      if (hasValidCategory) {
        return prev;
      }

      return {
        ...prev,
        category: categories[0].id,
      };
    });
  }, [categories]);

  const updateDraft = (field: keyof typeof menuDraft, value: string | boolean) => {
    setMenuDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveDish = async () => {
    const result = await saveDraft(menuDraft);
    setMenuMessage(result.message);
    if (result.ok) {
      setMenuDraft(createEmptyDraft());
    }
  };

  const handleEditDish = (item: MenuItem) => {
    setMenuDraft(createDraftFromItem(item));
    setMenuMessage(`Editando ${item.name}`);
    setActiveSection('menu');
  };

  const handleDeleteDish = async (id: string) => {
    const result = await deleteItem(id);
    if (result.ok && menuDraft.id === id) {
      setMenuDraft(createEmptyDraft());
    }
    setMenuMessage(result.message);
  };

  const handleResetMenu = async () => {
    const result = await resetMenu();
    if (result.ok) {
      setMenuDraft(createEmptyDraft());
      setCategoryDraft({ id: '', label: '', emoji: '🍽️' });
    }
    setMenuMessage(result.message);
  };

  const handleSaveCategory = async () => {
    const result = categoryDraft.id
      ? await updateCategory(categoryDraft.id, { label: categoryDraft.label, emoji: categoryDraft.emoji })
      : await addCategory({ label: categoryDraft.label, emoji: categoryDraft.emoji });
    setMenuMessage(result.message);
    if (result.ok) {
      setCategoryDraft({ id: '', label: '', emoji: '🍽️' });
    }
  };

  const handleEditCategory = (category: MenuCategory) => {
    setCategoryDraft({ id: category.id, label: category.label, emoji: category.emoji });
    setMenuMessage(`Editando categoría ${category.label}`);
  };

  const handleRemoveCategory = async (id: string) => {
    const result = await removeCategory(id);
    setMenuMessage(result.message);
    if (result.ok && menuDraft.category === id) {
      setMenuDraft((prev) => ({ ...prev, category: categories.find((category) => category.id !== id)?.id ?? prev.category }));
    }
    if (result.ok && categoryDraft.id === id) {
      setCategoryDraft({ id: '', label: '', emoji: '🍽️' });
    }
  };

  const handleMoveCategory = async (id: string, direction: 'up' | 'down') => {
    const index = categories.findIndex((category) => category.id === id);
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || targetIndex < 0 || targetIndex >= categories.length) {
      return;
    }

    const orderedIds = [...categories.map((category) => category.id)];
    const [movedId] = orderedIds.splice(index, 1);
    orderedIds.splice(targetIndex, 0, movedId);
    const result = await reorderCategories(orderedIds);
    setMenuMessage(result.message);
  };

  const handleMoveDish = async (id: string, direction: 'up' | 'down') => {
    const index = menuItems.findIndex((item) => item.id === id);
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || targetIndex < 0 || targetIndex >= menuItems.length) {
      return;
    }

    const orderedIds = [...menuItems.map((item) => item.id)];
    const [movedId] = orderedIds.splice(index, 1);
    orderedIds.splice(targetIndex, 0, movedId);
    const result = await reorderItems(orderedIds);
    setMenuMessage(result.message);
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setMenuMessage('Solo se permiten imágenes JPG o PNG.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMenuDraft((prev) => ({ ...prev, image: reader.result as string }));
        setMenuMessage(`Imagen cargada localmente: ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleSaveOperationalSettings = async () => {
    const normalizedVatRate = Number.parseFloat(vatRate || '0');
    const normalizedServingFee = Number.parseFloat(servingFee || '0');
    const normalizedFlatFee = Number.parseFloat(flatFee || '0');

    if (!Number.isFinite(normalizedVatRate) || normalizedVatRate < 0) {
      setSettingsMessage('La tasa de IVA debe ser un porcentaje válido.');
      return;
    }

    if (!Number.isFinite(normalizedServingFee) || normalizedServingFee < 0) {
      setSettingsMessage('El cargo por servicio debe ser un porcentaje válido.');
      return;
    }

    if (!Number.isFinite(normalizedFlatFee) || normalizedFlatFee < 0) {
      setSettingsMessage('El cobro fijo por comensal debe ser un valor válido en COP.');
      return;
    }

    const result = await saveSettings({
      restaurantName: restaurantName.trim() || settings.restaurantName,
      currencyCode: currency,
      vatRate: normalizedVatRate / 100,
      servingFeeRate: normalizedServingFee / 100,
      flatFeePerGuest: Math.round(normalizedFlatFee),
      autoCloseAccounts: autoClose,
      printReceipts,
    });

    setSettingsMessage(result.message);
  };

  const resetUserForm = (defaultRoleId = roles[0]?.id ?? '') => {
    setUserDraft(createEmptyUserDraft(defaultRoleId));
    setStaffFieldErrors({});
    setStaffFormMessage('');
  };

  const openCreateUserModal = () => {
    resetUserForm();
    setStaffFormMessage('');
    setUserModalOpen(true);
  };

  const openEditUserModal = (member: LocalUser) => {
    setUserDraft(buildUserDraftFromMember(member));
    setStaffFieldErrors({});
    setStaffFormMessage('Edita los datos operativos y guarda los cambios del colaborador.');
    setUserModalOpen(true);
  };

  const validateUserDraft = () => {
    const nextErrors: Partial<Record<'name' | 'email' | 'roleId' | 'pin' | 'shiftLabel', string>> = {};
    const trimmedName = userDraft.name.trim();
    const trimmedEmail = userDraft.email.trim();
    const trimmedPin = userDraft.pin.trim();
    const trimmedShiftLabel = userDraft.shiftLabel.trim();

    if (!trimmedName) {
      nextErrors.name = 'Ingresa el nombre completo del colaborador.';
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Ingresa el correo del colaborador.';
    } else if (!trimmedEmail.includes('@')) {
      nextErrors.email = 'Ingresa un correo válido para el acceso local.';
    }

    if (!userDraft.roleId) {
      nextErrors.roleId = 'Selecciona un rol operativo para el colaborador.';
    }

    if (!userDraft.id && !trimmedPin) {
      nextErrors.pin = 'Define un PIN operativo para el nuevo personal.';
    }

    if (!trimmedShiftLabel) {
      nextErrors.shiftLabel = 'Define una etiqueta o turno para identificar al colaborador.';
    }

    setStaffFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setStaffFormMessage('Completa todos los campos obligatorios antes de guardar el personal.');
      return false;
    }

    setStaffFormMessage('');
    return true;
  };

  const handleSaveUser = async () => {
    if (!validateUserDraft()) {
      return;
    }

    const payload = {
      name: userDraft.name.trim(),
      email: userDraft.email.trim(),
      roleId: userDraft.roleId,
      shiftLabel: userDraft.shiftLabel.trim(),
      status: userDraft.status,
    };

    const result = userDraft.id
      ? await updateUser(userDraft.id, { ...payload, pin: userDraft.pin.trim() || undefined })
      : await createUser({ ...payload, pin: userDraft.pin.trim() });

    setStaffMessage(result.message);
    setStaffFormMessage(result.message);
    if (result.ok) {
      resetUserForm();
      setUserModalOpen(false);
    }
  };

  const validateRoleDraft = () => {
    const nextErrors: Partial<Record<'name' | 'permissions', string>> = {};
    const trimmedName = roleDraft.name.trim();
    const screenPermissions = roleDraft.permissions.filter((permission) => permission.startsWith('screen.'));
    const actionPermissions = roleDraft.permissions.filter((permission) => !permission.startsWith('screen.'));

    if (!trimmedName) {
      nextErrors.name = 'Define un nombre claro para el nuevo rol.';
    }

    if (roleDraft.permissions.length < 2) {
      nextErrors.permissions = 'El rol debe tener al menos dos permisos para ser operativo.';
    } else if (screenPermissions.length === 0) {
      nextErrors.permissions = 'Selecciona al menos una pantalla visible para este rol.';
    } else if (actionPermissions.length === 0) {
      nextErrors.permissions = 'Selecciona al menos una acción operativa o administrativa para este rol.';
    }

    setRoleFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setRoleFormMessage('El rol todavía no cumple las reglas mínimas. Ajusta nombre y permisos antes de guardarlo.');
      return false;
    }

    setRoleFormMessage('');
    return true;
  };

  const handleSaveRole = async () => {
    if (!validateRoleDraft()) {
      return;
    }

    const result = await createRole({ ...roleDraft, name: roleDraft.name.trim() });
    setStaffMessage(result.message);
    setRoleFormMessage(result.message);
    if (result.ok) {
      setRoleDraft({ name: '', actor: 'mesero', permissions: DEFAULT_ROLE_PERMISSIONS });
      setRoleFieldErrors({});
      setShowRoleConfigurator(false);
    }
  };

  const handleSaveQrSettings = async () => {
    if (!selectedQrTable) {
      setQrSettingsMessage('No hay mesas disponibles para parametrizar el QR.');
      return;
    }

    if (!qrDraft.welcomeTitle.trim()) {
      setQrSettingsMessage('Define un título de bienvenida para la mesa seleccionada.');
      return;
    }

    if (!qrDraft.welcomeMessage.trim()) {
      setQrSettingsMessage('Define un mensaje operativo para el QR de la mesa.');
      return;
    }

    const result = await updateQrTableSettings(selectedQrTable.table.id, {
      enabled: qrDraft.enabled,
      defaultMode: qrDraft.defaultMode,
      allowCallWaiter: qrDraft.allowCallWaiter,
      allowViewAccount: qrDraft.allowViewAccount,
      allowSelfOrder: qrDraft.allowSelfOrder,
      welcomeTitle: qrDraft.welcomeTitle.trim(),
      welcomeMessage: qrDraft.welcomeMessage.trim(),
    });

    setQrSettingsMessage(result.message);
  };

  const handleOpenPayableOrder = (orderId: string, tableId?: string) => {
    if (tableId) {
      selectTable(tableId);
    }
    selectAccount(orderId);
    setNotificationsCenterOpen(false);
    setScreen('pos');
  };

  const handleOpenAlertContext = (input: { tableId?: string; orderId?: string; type: 'waiter' | 'account' | 'customer-order' }) => {
    if (input.tableId) {
      selectTable(input.tableId);
    }
    if (input.orderId) {
      selectAccount(input.orderId);
    }
    setNotificationsCenterOpen(false);
    setScreen(input.type === 'account' ? 'pos' : 'tables');
  };

  const handleOpenReadyOrder = (orderId: string, tableId?: string) => {
    if (tableId) {
      selectTable(tableId);
    }
    selectAccount(orderId);
    setNotificationsCenterOpen(false);
    setScreen('kitchen');
  };

  const handleDownloadQr = () => {
    if (!selectedQrTable) {
      return;
    }

    const svg = document.getElementById(`qr-preview-${selectedQrTable.table.id}`)?.querySelector('svg');
    if (!svg) {
      setQrSettingsMessage('No fue posible preparar la imagen del QR para descargar.');
      return;
    }

    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `qr-mesa-${selectedQrTable.table.number.toString().padStart(2, '0')}.svg`;
    link.click();
    URL.revokeObjectURL(url);
    setQrSettingsMessage('QR descargado en formato SVG para impresión.');
  };

  const handlePrintQr = () => {
    if (!selectedQrTable || typeof window === 'undefined') {
      return;
    }

    const preview = document.getElementById(`qr-preview-${selectedQrTable.table.id}`)?.innerHTML;
    if (!preview) {
      setQrSettingsMessage('No fue posible preparar el QR para impresión.');
      return;
    }

    const printWindow = window.open('', '_blank', 'width=420,height=760');
    if (!printWindow) {
      setQrSettingsMessage('El navegador bloqueó la ventana de impresión.');
      return;
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>Ticket QR mesa ${selectedQrTable.table.number}</title>
          <style>
            @page { size: 80mm auto; margin: 6mm; }
            * { box-sizing: border-box; }
            body {
              margin: 0;
              font-family: Arial, sans-serif;
              color: #111827;
              background: #ffffff;
            }
            .ticket {
              width: 68mm;
              margin: 0 auto;
              text-align: center;
            }
            .ticket h1 {
              margin: 0 0 6px;
              font-size: 20px;
              line-height: 1.15;
            }
            .ticket p {
              margin: 0;
              font-size: 11px;
              line-height: 1.45;
            }
            .qr-box {
              margin: 12px auto;
              padding: 10px;
              border: 1px dashed #cbd5e1;
              border-radius: 12px;
              background: #fff;
            }
            .ticket svg {
              width: 100% !important;
              height: auto !important;
              max-width: 220px;
            }
            .meta {
              margin-top: 10px;
              font-size: 10px;
              color: #6b7280;
            }
          </style>
        </head>
        <body>
          <div class="ticket">
            <h1>Mesa ${selectedQrTable.table.number.toString().padStart(2, '0')}</h1>
            <p>${selectedQrTable.settings.welcomeTitle}</p>
            <div class="qr-box">${preview}</div>
            <p>${selectedQrTable.settings.welcomeMessage}</p>
            <p class="meta">Formato optimizado para impresora termica de 80 mm</p>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    setQrSettingsMessage('Vista de ticket térmico abierta para la mesa seleccionada.');
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col overflow-hidden lg:flex-row" style={{ background: 'var(--bg-base)' }}>
      {/* Sidebar nav */}
      <div className="flex-shrink-0 border-b px-3 py-3 lg:w-52 lg:border-b-0 lg:border-r lg:p-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
        <p className="mb-3 px-2 text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Configuración</p>
        <div className="flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0">
          {SECTIONS.map(s => (
            <button key={s.id} onClick={() => setActiveSection(s.id)}
              className="flex min-h-[42px] flex-shrink-0 items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13px] font-medium transition-all duration-150 lg:w-full"
              style={{
                background: activeSection === s.id ? 'var(--accent-subtle)' : 'transparent',
                color: activeSection === s.id ? 'var(--accent)' : 'var(--text-secondary)',
              }}>
              <span style={{ opacity: activeSection === s.id ? 1 : 0.6 }}>{s.icon}</span>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="app-scroll flex-1 p-4 sm:p-6 lg:p-8">
        {(settingsBackendMessage || (activeSection !== 'menu' ? settingsMessage : null)) && activeSection !== 'menu' && (
          <div className="max-w-xl mb-4 rounded-[12px] border px-4 py-3" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
            <p className="text-[12px] font-semibold" style={{ color: 'var(--warning)' }}>
              {usingFallbackSettings ? 'Configuración operativa en modo local de respaldo' : 'Configuración operativa'}
            </p>
            <p className="text-[11px] mt-1" style={{ color: 'var(--warning)' }}>{settingsBackendMessage ?? settingsMessage}</p>
          </div>
        )}
        {activeSection === 'general' && (
          <div className="max-w-3xl space-y-6">
            <h1 className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Configuración general</h1>
            <Card>
              <div className="space-y-4">
                <Input label="Nombre del restaurante" value={restaurantName} onChange={e => setRestaurantName(e.target.value)} />
                <Input label="Dirección" defaultValue="Via Roma 12, Milano, Italia" />
                <Input label="Teléfono" defaultValue="+39 02 1234 5678" />
                <Input label="Correo" defaultValue="info@bella-italia.com" />
                <Select label="Moneda" value={currency} onChange={setCurrency}
                  options={[{ value: CURRENCY_CODE, label: CURRENCY_LABEL }]} />
              </div>
            </Card>
            <Card>
              <p className="font-semibold text-[14px] mb-4" style={{ color: 'var(--text-primary)' }}>Preferencias operativas</p>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Cerrar cuentas automáticamente después del pago</span>
                  <Toggle checked={autoClose} onChange={setAutoClose} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Imprimir tickets térmicos automáticamente</span>
                  <Toggle checked={printReceipts} onChange={setPrintReceipts} />
                </div>
              </div>
            </Card>
            <Card>
              <div className="space-y-4">
                <div>
                  <p className="font-semibold text-[14px]" style={{ color: 'var(--text-primary)' }}>Escala de interfaz por pantalla</p>
                  <p className="mt-1 text-[12px]" style={{ color: 'var(--text-muted)' }}>{uiScaleMessage}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {UI_SCALE_SCREEN_OPTIONS.map((entry) => (
                    <Input
                      key={entry.id}
                      label={`${entry.label} (%)`}
                      type="number"
                      min={70}
                      max={110}
                      value={String(uiScaleConfig[entry.id])}
                      onChange={(event) => handleUiScaleChange(entry.id, event.target.value)}
                      helper="Rango disponible entre 70 y 110."
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="sm" onClick={handleSaveUiScale}>Guardar escala</Button>
                  <Button variant="ghost" size="sm" onClick={handleResetUiScale}>Restablecer al 95%</Button>
                </div>
              </div>
            </Card>
            <Card>
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-[14px]" style={{ color: 'var(--text-primary)' }}>Sonidos de notificación</p>
                    <p className="mt-1 text-[12px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>{notificationSoundMessage}</p>
                  </div>
                  <Toggle
                    checked={notificationSoundConfig.enabled}
                    onChange={(enabled) => updateNotificationSoundConfig((current) => ({ ...current, enabled }))}
                  />
                </div>
                <Select
                  label="Modo de sonido"
                  value={notificationSoundConfig.mode}
                  onChange={(value) => updateNotificationSoundConfig((current) => ({ ...current, mode: value as NotificationSoundMode }))}
                  options={[
                    { value: 'by-role', label: 'Sonido distinto por rol' },
                    { value: 'shared', label: 'Un solo sonido para todos' },
                  ]}
                />
                {notificationSoundConfig.mode === 'shared' ? (
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <Select
                      label="Sonido común"
                      value={notificationSoundConfig.sharedSound}
                      onChange={(value) => updateNotificationSoundConfig((current) => ({ ...current, sharedSound: value as NotificationSoundId }))}
                      options={NOTIFICATION_SOUND_OPTIONS}
                    />
                    <div className="flex items-end">
                      <Button variant="outline" size="sm" onClick={() => handleTestNotificationSound('administrador', notificationSoundConfig.sharedSound)}>Probar</Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {ACTOR_OPTIONS.map((actorOption) => {
                      const actorId = actorOption.value as OperationalActor;
                      return (
                        <div key={actorId} className="grid gap-2 rounded-[12px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                          <Select
                            label={actorOption.label}
                            value={notificationSoundConfig.roleSounds[actorId]}
                            onChange={(value) => updateNotificationSoundConfig((current) => ({
                              ...current,
                              roleSounds: { ...current.roleSounds, [actorId]: value as NotificationSoundId },
                            }))}
                            options={NOTIFICATION_SOUND_OPTIONS}
                          />
                          <Button variant="ghost" size="sm" onClick={() => handleTestNotificationSound(actorId)}>Probar sonido</Button>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="sm" onClick={handleSaveNotificationSounds}>Guardar sonidos</Button>
                  <Button variant="ghost" size="sm" onClick={() => handleTestNotificationSound(session?.user.actor ?? 'administrador')}>Probar mi rol</Button>
                </div>
              </div>
            </Card>
            <Card>
              <div className="space-y-2">
                <p className="font-semibold text-[14px]" style={{ color: 'var(--text-primary)' }}>Impresión operativa</p>
                <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Este sistema debe trabajar con impresoras térmicas de ticket, no con hojas grandes. Los QR y recibos deben salir optimizados para rollo de 80 mm.
                </p>
              </div>
            </Card>
            <Button variant="primary" onClick={() => { void handleSaveOperationalSettings(); }} loading={isSavingSettings} disabled={isLoadingSettings || !canManageSettings}>Guardar cambios</Button>
          </div>
        )}

        {activeSection === 'menu' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h1 className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Menú y platos</h1>
                <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>Carga platos, características y valor. La configuración ahora se guarda en SQLite local y alimenta POS y Mesero Móvil.</p>
                {databasePath && <p className="text-[11px] mt-2" style={{ color: 'var(--text-muted)' }}>Base SQLite local: {databasePath}</p>}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setMenuDraft(createEmptyDraft())} disabled={isSyncing || !canManageCatalog}>Nuevo plato</Button>
                <Button variant="danger" size="sm" onClick={handleResetMenu} disabled={isSyncing || !canManageCatalog}>Restaurar catálogo</Button>
              </div>
            </div>

            {backendMessage && (
              <Card style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
                <div className="flex items-start gap-3">
                  <span style={{ color: 'var(--warning)' }}><IconWarning size={16} /></span>
                  <div>
                    <p className="text-[13px] font-semibold" style={{ color: 'var(--warning)' }}>
                      {usingFallbackData ? 'Backend local no disponible' : 'No se pudo completar la operación'}
                    </p>
                    <p className="text-[12px] mt-1" style={{ color: 'var(--warning)' }}>{backendMessage}</p>
                  </div>
                </div>
              </Card>
            )}

            {isLoading && (
              <Card>
                <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Cargando catálogo desde SQLite local...</p>
              </Card>
            )}

            <div className="grid gap-6 xl:grid-cols-[minmax(340px,0.95fr)_minmax(420px,1.05fr)]">
              <Card>
                <div className="space-y-4">
                  <div>
                    <p className="font-semibold text-[14px]" style={{ color: 'var(--text-primary)' }}>{menuDraft.id ? 'Editar plato' : 'Agregar plato'}</p>
                    <p className="text-[12px] mt-1" style={{ color: 'var(--text-muted)' }}>{menuMessage}</p>
                  </div>
                  <Input label="Nombre del plato" value={menuDraft.name} onChange={(e) => updateDraft('name', e.target.value)} placeholder="Ej. Hamburguesa especial" />
                  <Input label="Características / descripción" value={menuDraft.description} onChange={(e) => updateDraft('description', e.target.value)} placeholder="Ingredientes, preparación o notas del plato" />
                  <Select
                    label="Categoría"
                    value={menuDraft.category}
                    onChange={(value) => updateDraft('category', value)}
                    options={categories.map((category) => ({ value: category.id, label: category.label }))}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input label="Valor actual (COP)" type="text" value={menuDraft.price} onChange={(e) => updateDraft('price', e.target.value)} placeholder="15500" />
                    <Input label="Valor anterior (COP)" type="text" value={menuDraft.originalPrice} onChange={(e) => updateDraft('originalPrice', e.target.value)} placeholder="Opcional" />
                  </div>
                  <Input label="Imagen" value={menuDraft.image} onChange={(e) => updateDraft('image', e.target.value)} placeholder="https://..." />
                  <div className="space-y-2">
                    <label className="text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>Subir foto JPG o PNG</label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleImageUpload}
                      disabled={isSyncing}
                      className="w-full rounded-[10px] border px-3 py-2 text-[13px]"
                      style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                    />
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>La imagen se convierte y se guarda dentro de la base SQLite local junto con el plato.</p>
                  </div>
                  {menuDraft.image && (
                    <div className="rounded-[12px] overflow-hidden border" style={{ borderColor: 'var(--border)', width: 180, height: 120 }}>
                      <img src={menuDraft.image} alt={menuDraft.name || 'Vista previa del plato'} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <Input label="Características rápidas" value={menuDraft.tags} onChange={(e) => updateDraft('tags', e.target.value)} placeholder="picante, vegetariano, sin gluten" helper="Separa cada característica con coma." />
                  <Toggle checked={menuDraft.popular} onChange={(value) => updateDraft('popular', value)} label="Marcar como popular" />
                  <div className="flex gap-2 flex-wrap">
                    <Button variant="primary" onClick={handleSaveDish} loading={isSyncing} disabled={!canManageCatalog}>{menuDraft.id ? 'Guardar cambios' : 'Agregar al menú'}</Button>
                    <Button variant="ghost" onClick={() => setMenuDraft(createEmptyDraft())} disabled={isSyncing || !canManageCatalog}>Limpiar formulario</Button>
                  </div>
                </div>
              </Card>

              <div className="space-y-6">
                <Card>
                  <div className="space-y-4">
                    <div>
                      <p className="font-semibold text-[14px]" style={{ color: 'var(--text-primary)' }}>Categorías del menú</p>
                      <p className="text-[12px] mt-1" style={{ color: 'var(--text-muted)' }}>Agrega, edita, elimina y reordena categorías disponibles para los platos.</p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[90px_minmax(0,1fr)_auto]">
                      <Input label="Emoji" value={categoryDraft.emoji} onChange={(e) => setCategoryDraft((prev) => ({ ...prev, emoji: e.target.value }))} placeholder="🍽️" />
                      <Input label="Nombre categoría" value={categoryDraft.label} onChange={(e) => setCategoryDraft((prev) => ({ ...prev, label: e.target.value }))} placeholder="Ej. Entradas" />
                      <div className="flex items-end">
                        <Button variant="primary" onClick={handleSaveCategory} loading={isSyncing} disabled={!canManageCatalog}>{categoryDraft.id ? 'Guardar' : 'Agregar'}</Button>
                      </div>
                    </div>
                    {categoryDraft.id && (
                      <div className="flex justify-end">
                        <Button variant="ghost" size="sm" onClick={() => setCategoryDraft({ id: '', label: '', emoji: '🍽️' })} disabled={isSyncing || !canManageCatalog}>Cancelar edición</Button>
                      </div>
                    )}
                    <div className="space-y-2">
                      {categories.map((category, index) => (
                        <div key={category.id} className="flex items-center gap-3 rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                          <span className="text-[18px]">{category.emoji}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>{category.label}</p>
                            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{category.id}</p>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="xs" onClick={() => handleMoveCategory(category.id, 'up')} disabled={!canManageCatalog || isSyncing || index === 0}><IconChevronUp size={12} /></Button>
                            <Button variant="ghost" size="xs" onClick={() => handleMoveCategory(category.id, 'down')} disabled={!canManageCatalog || isSyncing || index === categories.length - 1}><IconChevronDown size={12} /></Button>
                            <Button variant="outline" size="xs" onClick={() => handleEditCategory(category)} disabled={isSyncing || !canManageCatalog}><IconCheck size={12} /> Editar</Button>
                            <Button variant="danger" size="xs" onClick={() => handleRemoveCategory(category.id)} disabled={isSyncing || !canManageCatalog}><IconX size={12} /> Eliminar</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>

                <Card padding="none">
                  <div className="px-4 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
                    <p className="font-semibold text-[14px]" style={{ color: 'var(--text-primary)' }}>Catálogo local</p>
                    <p className="text-[12px] mt-1" style={{ color: 'var(--text-muted)' }}>{menuItems.length} platos disponibles para venta.</p>
                  </div>
                  <div className="max-h-[420px] overflow-y-auto">
                    {menuItems.map((item, index) => (
                      <div key={item.id}>
                        {index > 0 && <div className="h-px mx-4" style={{ background: 'var(--border)' }} />}
                        <div className="p-4 flex gap-4 items-start">
                          <div className="w-18 h-18 rounded-[10px] overflow-hidden flex-shrink-0" style={{ width: 72, height: 72 }}>
                            <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>{item.name}</p>
                                <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>{categories.find((category) => category.id === item.category)?.label} · {formatCurrency(item.price)}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                {item.popular && <span className="px-2 py-1 rounded-full text-[10px] font-semibold" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>Popular</span>}
                                <div className="flex items-center gap-1">
                                  <Button variant="ghost" size="xs" onClick={() => handleMoveDish(item.id, 'up')} disabled={!canManageCatalog || isSyncing || index === 0}><IconChevronUp size={12} /></Button>
                                  <Button variant="ghost" size="xs" onClick={() => handleMoveDish(item.id, 'down')} disabled={!canManageCatalog || isSyncing || index === menuItems.length - 1}><IconChevronDown size={12} /></Button>
                                </div>
                              </div>
                            </div>
                            <p className="text-[12px] mt-2" style={{ color: 'var(--text-secondary)' }}>{item.description}</p>
                            {item.tags && item.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {item.tags.map((tag) => (
                                  <span key={tag} className="px-2 py-1 rounded-full text-[10px]" style={{ background: 'var(--bg-surface)', color: 'var(--text-secondary)' }}>{tag}</span>
                                ))}
                              </div>
                            )}
                            <div className="flex gap-2 mt-3">
                              <Button variant="outline" size="sm" onClick={() => handleEditDish(item)} disabled={isSyncing || !canManageCatalog}><IconCheck size={12} /> Editar</Button>
                              <Button variant="danger" size="sm" onClick={() => handleDeleteDish(item.id)} disabled={isSyncing || !canManageCatalog}><IconX size={12} /> Eliminar</Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'staff' && (
          <div className="max-w-5xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Personal y roles</h1>
                <p className="mt-1 text-[13px]" style={{ color: 'var(--text-muted)' }}>Crea personal desde un flujo guiado y usa roles para controlar qué puede ver y hacer cada perfil.</p>
              </div>
              <Button variant="primary" size="sm" disabled={!canManageStaff} onClick={openCreateUserModal}>+ Agregar personal</Button>
            </div>
            <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
              <Card>
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>Resumen del módulo</p>
                      <p className="mt-2 text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{staffMessage}</p>
                    </div>
                    <Badge variant="accent">SQLite local</Badge>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-[12px] border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Personal total</p>
                      <p className="mt-2 text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{users.length}</p>
                    </div>
                    <div className="rounded-[12px] border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Activos</p>
                      <p className="mt-2 text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{activeUsersCount}</p>
                    </div>
                    <div className="rounded-[12px] border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Roles</p>
                      <p className="mt-2 text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{roles.length}</p>
                    </div>
                  </div>
                </div>
              </Card>

              <Card>
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>Parametrización avanzada</p>
                      <p className="mt-1 text-[12px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>Si necesitas más control, crea un rol a medida y luego asígnalo al nuevo personal desde el modal.</p>
                    </div>
                    <Button variant="ghost" size="sm" disabled={!canManageStaff} onClick={() => setShowRoleConfigurator((prev) => !prev)}>
                      {showRoleConfigurator ? 'Ocultar' : 'Configurar roles'}
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {roles.map((role) => (
                      <div key={role.id} className="rounded-full border px-3 py-1.5 text-[11px]" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)', color: 'var(--text-secondary)' }}>
                        {role.name} · {role.permissions.length} permisos
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            </div>

            {showRoleConfigurator && (
              <Card>
                <div className="space-y-4">
                  <Divider label="Crear rol administrativo u operativo" />
                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-[12px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Mínimo requerido</p>
                      <p className="mt-2 text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>1 pantalla visible y 1 acción operativa o administrativa.</p>
                    </div>
                    <div className="rounded-[12px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Permisos activos</p>
                      <p className="mt-2 text-[20px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{roleDraft.permissions.length}</p>
                    </div>
                    <div className="rounded-[12px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Actor base</p>
                      <p className="mt-2 text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{ACTOR_OPTIONS.find((option) => option.value === roleDraft.actor)?.label ?? 'Mesero'}</p>
                    </div>
                  </div>
                  {roleFormMessage && (
                    <div className="rounded-[12px] border px-4 py-3" style={{ borderColor: roleFieldErrors.name || roleFieldErrors.permissions ? 'var(--warning)' : 'var(--border)', background: roleFieldErrors.name || roleFieldErrors.permissions ? 'var(--warning-bg)' : 'var(--bg-card)' }}>
                      <p className="text-[12px]" style={{ color: roleFieldErrors.name || roleFieldErrors.permissions ? 'var(--warning)' : 'var(--text-secondary)' }}>{roleFormMessage}</p>
                    </div>
                  )}
                  <div className="grid gap-4 md:grid-cols-2">
                    <Input label="Nombre del rol" value={roleDraft.name} error={roleFieldErrors.name} onChange={(event) => setRoleDraft((prev) => ({ ...prev, name: event.target.value }))} placeholder="Ej. Supervisor de caja" />
                    <Select
                      label="Actor base"
                      value={roleDraft.actor}
                      onChange={(value) => setRoleDraft((prev) => ({ ...prev, actor: value as OperationalActor }))}
                      options={ACTOR_OPTIONS}
                    />
                  </div>
                  <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {permissionOptions.map((permission) => {
                      const checked = roleDraft.permissions.includes(permission);
                      const meta = PERMISSION_META[permission];
                      return (
                        <label key={permission} className="flex items-start gap-3 rounded-[12px] border px-3 py-3 text-[12px]" style={{ borderColor: checked ? 'var(--accent)' : 'var(--border)', background: checked ? 'var(--accent-subtle)' : 'var(--bg-card)', color: 'var(--text-secondary)' }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) => {
                              setRoleDraft((prev) => ({
                                ...prev,
                                permissions: event.target.checked
                                  ? [...prev.permissions, permission]
                                  : prev.permissions.filter((item) => item !== permission),
                              }));
                            }}
                          />
                          <span>
                            <span className="block font-medium" style={{ color: 'var(--text-primary)' }}>{meta.label}</span>
                            <span className="mt-1 block text-[11px]" style={{ color: 'var(--text-muted)' }}>{meta.description}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {roleFieldErrors.permissions && <p className="text-[11px]" style={{ color: 'var(--error)' }}>{roleFieldErrors.permissions}</p>}
                  <div className="flex justify-end">
                    <Button variant="primary" disabled={!canManageStaff} onClick={() => { void handleSaveRole(); }}>Guardar rol</Button>
                  </div>
                </div>
              </Card>
            )}

            <Card>
              <div className="grid gap-3 md:grid-cols-[1.3fr_0.85fr_0.85fr]">
                <Input label="Buscar personal" value={staffSearch} onChange={(event) => setStaffSearch(event.target.value)} placeholder="Nombre, correo, rol o turno" />
                <Select label="Filtrar por rol" value={staffRoleFilter} onChange={setStaffRoleFilter} options={[{ value: 'all', label: 'Todos los roles' }, ...roleOptions]} />
                <Select label="Filtrar por estado" value={staffStatusFilter} onChange={(value) => setStaffStatusFilter(value as 'all' | 'active' | 'blocked')} options={STAFF_FILTER_STATUS_OPTIONS} />
              </div>
            </Card>

            <Card padding="none">
              {users.length === 0 && (
                <div className="p-5">
                  <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Todavía no hay personal registrado. Usa “Agregar personal” para crear el primer colaborador.</p>
                </div>
              )}
              {users.length > 0 && filteredUsers.length === 0 && (
                <div className="p-5">
                  <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>No hay resultados con los filtros actuales. Ajusta la búsqueda, el rol o el estado.</p>
                </div>
              )}
              {filteredUsers.map((member, i) => (
                <div key={member.id}>
                  {i > 0 && <div className="h-px mx-4" style={{ background: 'var(--border)' }} />}
                  <div className="flex items-center gap-3 p-4">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-[13px] flex-shrink-0"
                      style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                      {toInitials(member.name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>{member.name}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{member.email}{member.shiftLabel ? ` · ${member.shiftLabel}` : ''}</p>
                    </div>
                    <span className="text-[11px] px-2.5 py-1 rounded-full font-medium" style={{ background: 'var(--bg-surface)', color: 'var(--text-secondary)' }}>{member.roleName}</span>
                    <span className="w-2 h-2 rounded-full" style={{ background: member.status === 'active' ? 'var(--success)' : 'var(--border-strong)' }} />
                    <Button variant="ghost" size="xs" disabled={!canManageStaff} onClick={() => openEditUserModal(member)}>Editar</Button>
                  </div>
                </div>
              ))}
            </Card>

            <Modal open={userModalOpen} onClose={() => { setUserModalOpen(false); resetUserForm(); }} title={userDraft.id ? 'Editar personal' : 'Agregar personal'} width={860}>
              <div className="p-6">
                <div className="grid gap-6 lg:grid-cols-[1fr_0.92fr]">
                  <div className="space-y-4">
                    <div>
                      <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{userDraft.id ? 'Actualiza el colaborador seleccionado' : 'Registra un nuevo colaborador'}</p>
                      <p className="mt-1 text-[12px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        Completa los datos operativos. El sistema mostrará de inmediato qué puede ver y hacer el rol elegido.
                      </p>
                    </div>

                    {staffFormMessage && (
                      <div className="rounded-[12px] border px-4 py-3" style={{ borderColor: staffFieldErrors.name || staffFieldErrors.email || staffFieldErrors.roleId || staffFieldErrors.pin || staffFieldErrors.shiftLabel ? 'var(--warning)' : 'var(--border)', background: staffFieldErrors.name || staffFieldErrors.email || staffFieldErrors.roleId || staffFieldErrors.pin || staffFieldErrors.shiftLabel ? 'var(--warning-bg)' : 'var(--bg-card)' }}>
                        <p className="text-[12px]" style={{ color: staffFieldErrors.name || staffFieldErrors.email || staffFieldErrors.roleId || staffFieldErrors.pin || staffFieldErrors.shiftLabel ? 'var(--warning)' : 'var(--text-secondary)' }}>{staffFormMessage}</p>
                      </div>
                    )}

                    <div className="grid gap-4 md:grid-cols-2">
                      <Input label="Nombre completo" value={userDraft.name} error={staffFieldErrors.name} onChange={(event) => setUserDraft((prev) => ({ ...prev, name: event.target.value }))} placeholder="Ej. Laura Admin" />
                      <Input label="Correo" value={userDraft.email} error={staffFieldErrors.email} onChange={(event) => setUserDraft((prev) => ({ ...prev, email: event.target.value }))} placeholder="Ej. laura@resto.local" />
                      <div className="flex flex-col gap-1">
                        <Select label="Rol" value={userDraft.roleId} onChange={(value) => setUserDraft((prev) => ({ ...prev, roleId: value }))} options={roleOptions} />
                        {staffFieldErrors.roleId && <p className="text-[11px]" style={{ color: 'var(--error)' }}>{staffFieldErrors.roleId}</p>}
                      </div>
                      <Input label="PIN operativo" value={userDraft.pin} error={staffFieldErrors.pin} onChange={(event) => setUserDraft((prev) => ({ ...prev, pin: event.target.value }))} placeholder={userDraft.id ? 'Déjalo vacío para conservar el actual' : 'Ej. 1234'} helper={userDraft.id ? 'Solo escribe un PIN si deseas reemplazar el actual.' : 'Este PIN será requerido en el inicio de sesión local.'} />
                      <Input label="Turno / etiqueta" value={userDraft.shiftLabel} error={staffFieldErrors.shiftLabel} onChange={(event) => setUserDraft((prev) => ({ ...prev, shiftLabel: event.target.value }))} placeholder="Ej. Caja noche" />
                      <Select label="Estado" value={userDraft.status} onChange={(value) => setUserDraft((prev) => ({ ...prev, status: value as 'active' | 'blocked' }))} options={STAFF_STATUS_OPTIONS} />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <Card>
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Permisos del rol</p>
                            <p className="mt-1 text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>{selectedRole?.name ?? 'Selecciona un rol'}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {selectedRole && <Badge variant="info">{enabledPermissionCount} habilitados</Badge>}
                            {selectedRole && <Badge variant="muted">{disabledPermissionCount} no habilitados</Badge>}
                          </div>
                        </div>
                        <p className="text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                          {selectedRole
                            ? `Este perfil hereda el actor base ${selectedRole.actor}. Lo marcado con check queda habilitado; lo gris indica lo que el rol no puede ver o ejecutar.`
                            : 'Selecciona un rol para revisar qué pantallas y acciones quedarán habilitadas para este colaborador.'}
                        </p>
                      </div>
                    </Card>

                    <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
                      {selectedRolePermissions.length > 0 ? selectedRolePermissions.map((group) => (
                        <Card key={group.area} padding="sm">
                          <div className="space-y-3">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>{group.area}</p>
                            <div className="space-y-2">
                              {group.items.map((item) => (
                                <div key={item.key} className="flex items-start gap-3 rounded-[10px] px-3 py-2" style={{ background: 'var(--bg-card)', opacity: item.enabled ? 1 : 0.72 }}>
                                  <div className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full" style={{ background: item.enabled ? 'var(--success-bg)' : 'var(--bg-surface)', color: item.enabled ? 'var(--success)' : 'var(--text-muted)' }}>
                                    {item.enabled ? <IconCheck size={12} /> : <IconX size={12} />}
                                  </div>
                                  <div>
                                    <p className="text-[12px] font-medium" style={{ color: item.enabled ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{item.label}</p>
                                    <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>{item.description}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </Card>
                      )) : (
                        <Card>
                          <p className="text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>No hay permisos para mostrar todavía. Selecciona un rol o crea uno nuevo desde la parametrización avanzada.</p>
                        </Card>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => { setUserModalOpen(false); resetUserForm(); }}>Cancelar</Button>
                  <Button variant="primary" disabled={!canManageStaff} onClick={() => { void handleSaveUser(); }}>{userDraft.id ? 'Guardar cambios' : 'Crear personal'}</Button>
                </div>
              </div>
            </Modal>
          </div>
        )}

        {activeSection === 'qr' && (
          <div className="max-w-6xl space-y-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h1 className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>QR y autoservicio</h1>
                <p className="mt-1 text-[13px]" style={{ color: 'var(--text-muted)' }}>Cada mesa tiene su propio QR, su ruta pública y sus reglas operativas para atención, cuenta y autoservicio.</p>
              </div>
              <Badge variant="accent">{qrTables.length} mesas parametrizadas</Badge>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
              <Card>
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>Resumen del módulo</p>
                      <p className="mt-2 text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{qrSettingsMessage}</p>
                    </div>
                    <Badge variant="info">{serviceAlerts.length} alertas abiertas</Badge>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-[12px] border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Mesas activas</p>
                      <p className="mt-2 text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{qrTables.filter((entry) => entry.settings.enabled).length}</p>
                    </div>
                    <div className="rounded-[12px] border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Autoservicio</p>
                      <p className="mt-2 text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{qrTables.filter((entry) => entry.settings.allowSelfOrder).length}</p>
                    </div>
                    <div className="rounded-[12px] border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Solicitudes abiertas</p>
                      <p className="mt-2 text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{serviceAlerts.length}</p>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
                    <Select
                      label="Mesa"
                      value={selectedQrTable?.table.id ?? ''}
                      onChange={setSelectedQrTableId}
                      options={qrTables.map((entry) => ({ value: entry.table.id, label: `${entry.table.name ?? `Mesa ${entry.table.number.toString().padStart(2, '0')}`} · ${entry.table.status}` }))}
                    />
                    <Select
                      label="Modo por defecto"
                      value={qrDraft.defaultMode}
                      onChange={(value) => setQrDraft((prev) => ({ ...prev, defaultMode: value as QrEntryMode }))}
                      options={QR_MODE_OPTIONS}
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <Input label="Título de bienvenida" value={qrDraft.welcomeTitle} onChange={(event) => setQrDraft((prev) => ({ ...prev, welcomeTitle: event.target.value }))} />
                    <Input label="Mensaje del QR" value={qrDraft.welcomeMessage} onChange={(event) => setQrDraft((prev) => ({ ...prev, welcomeMessage: event.target.value }))} />
                  </div>

                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-[12px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>QR habilitado</span>
                        <Toggle checked={qrDraft.enabled} onChange={(value) => setQrDraft((prev) => ({ ...prev, enabled: value }))} />
                      </div>
                    </div>
                    <div className="rounded-[12px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Llamar mesero</span>
                        <Toggle checked={qrDraft.allowCallWaiter} onChange={(value) => setQrDraft((prev) => ({ ...prev, allowCallWaiter: value }))} />
                      </div>
                    </div>
                    <div className="rounded-[12px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Ver cuenta</span>
                        <Toggle checked={qrDraft.allowViewAccount} onChange={(value) => setQrDraft((prev) => ({ ...prev, allowViewAccount: value }))} />
                      </div>
                    </div>
                    <div className="rounded-[12px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Autoservicio</span>
                        <Toggle checked={qrDraft.allowSelfOrder} onChange={(value) => setQrDraft((prev) => ({ ...prev, allowSelfOrder: value }))} />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="primary" disabled={!canManageSettings} loading={isSyncingOperations} onClick={() => { void handleSaveQrSettings(); }}>Guardar configuración QR</Button>
                    <Button variant="outline" onClick={handleDownloadQr} disabled={!selectedQrTable}>Descargar QR</Button>
                    <Button variant="ghost" onClick={handlePrintQr} disabled={!selectedQrTable}>Imprimir QR</Button>
                  </div>
                </div>
              </Card>

              <div className="space-y-4">
                <Card>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Vista previa del QR</p>
                        <p className="mt-1 text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>{selectedQrTable?.table.name ?? `Mesa ${selectedQrTable?.table.number?.toString().padStart(2, '0') ?? '--'}`}</p>
                      </div>
                      <Badge variant={qrDraft.enabled ? 'success' : 'muted'}>{qrDraft.enabled ? 'Activo' : 'Deshabilitado'}</Badge>
                    </div>
                    <div id={selectedQrTable ? `qr-preview-${selectedQrTable.table.id}` : undefined} className="flex flex-col items-center gap-4">
                      <div className="rounded-[20px] bg-white p-4">
                        <QRCode value={selectedQrTable?.publicUrl ?? ''} size={220} />
                      </div>
                      <div className="w-full rounded-[12px] border px-4 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Enlace público</p>
                        <p className="mt-2 break-all text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{selectedQrTable?.publicUrl ?? 'Sin URL disponible'}</p>
                      </div>
                    </div>
                  </div>
                </Card>

                <Card>
                  <div className="space-y-3">
                    <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>Qué puede hacer esta mesa</p>
                    <div className="space-y-2">
                      {[
                        { enabled: qrDraft.allowSelfOrder, label: 'Ver menús del día y enviar pedidos', hint: 'El cliente arma el pedido y llega a cocina/caja.' },
                        { enabled: qrDraft.allowCallWaiter, label: 'Llamar / pedir atención', hint: 'Genera alerta operativa para mesero/caja.' },
                        { enabled: qrDraft.allowViewAccount, label: 'Revisar cuenta real', hint: 'Muestra el consumo real acumulado de la mesa.' },
                      ].map((item) => (
                        <div key={item.label} className="rounded-[12px] border px-3 py-3" style={{ borderColor: item.enabled ? 'var(--accent)' : 'var(--border)', background: item.enabled ? 'var(--accent-subtle)' : 'var(--bg-card)' }}>
                          <p className="text-[12px] font-medium" style={{ color: 'var(--text-primary)' }}>{item.label}</p>
                          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>{item.hint}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'pricing' && (
          <div className="max-w-xl space-y-6">
            <h1 className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Precios e impuestos</h1>
            <Card>
              <div className="space-y-4">
                <Input label="Tasa de IVA (%)" value={vatRate} onChange={e => setVatRate(e.target.value)} helper="Usa 0 para desactivar el IVA" type="number" />
                <Input label="Cargo por servicio (%)" value={servingFee} onChange={e => setServingFee(e.target.value)} type="number" />
                <Input label="Cobro fijo por comensal (COP)" value={flatFee} onChange={e => setFlatFee(e.target.value)} type="number" />
              </div>
            </Card>
            <div className="p-4 rounded-[12px] border" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
              <p className="text-[13px]" style={{ color: 'var(--warning)' }}>
                ⚠️ Los cambios en reglas de precio aplican solo a los pedidos <strong>nuevos</strong>.
              </p>
            </div>
            <Button variant="primary" onClick={() => { void handleSaveOperationalSettings(); }} loading={isSavingSettings} disabled={isLoadingSettings || !canManageSettings}>Guardar precios</Button>
          </div>
        )}

        {activeSection === 'notifications' && (
          <div className="max-w-5xl space-y-6">
            <h1 className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Notificaciones</h1>
            <Card>
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div>
                    <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>Centro operativo</p>
                    <p className="mt-2 text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      Administra alertas, pedidos listos y cuentas por cobrar desde una sola interfaz con acceso directo al contexto operativo.
                    </p>
                  </div>
                  <Button variant="primary" onClick={() => setNotificationsCenterOpen(true)}>
                    Abrir centro de notificaciones
                  </Button>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded-[14px] border p-4" style={{ borderColor: 'var(--border)', background: 'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(237,234,228,0.9) 100%)' }}>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Alertas abiertas</p>
                    <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{serviceAlerts.length}</p>
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>Solicitudes QR y operativas pendientes</p>
                  </div>
                  <div className="rounded-[14px] border p-4" style={{ borderColor: 'var(--border)', background: 'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(237,234,228,0.9) 100%)' }}>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Listos en cocina</p>
                    <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{readyOrders.length}</p>
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>Pedidos preparados para entregar</p>
                  </div>
                  <div className="rounded-[14px] border p-4" style={{ borderColor: 'var(--border)', background: 'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(237,234,228,0.9) 100%)' }}>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Por cobrar</p>
                    <p className="mt-2 text-[24px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{payableOrders.length}</p>
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>Cuentas listas para cargar en POS</p>
                  </div>
                </div>

                <div className="rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Vista rápida</p>
                  <p className="mt-2 text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    Cuando abras el popup podrás resolver alertas, abrir una mesa con solicitud de cuenta o cargar directamente una cuenta por cobrar en la pantalla POS para terminar el cobro.
                  </p>
                </div>
              </div>
            </Card>
            <Card>
              <div className="space-y-4">
                {([
                  ['kitchen', 'Alertas de cocina lista', 'Notificar cuando cocina marque pedidos como listos'],
                  ['orders', 'Alertas de nuevos pedidos', 'Avisar cuando se registre un pedido nuevo'],
                  ['payments', 'Pago completado', 'Notificar cuando se procese un pago'],
                  ['reports', 'Resumen diario', 'Enviar resumen de cierre del día'],
                ] as const).map(([key, label, desc]) => (
                  <div key={key} className="flex items-center justify-between gap-4 py-2">
                    <div>
                      <p className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>{label}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{desc}</p>
                    </div>
                    <Toggle
                        checked={notifications[key]}
                        onChange={v => setNotifications(prev => ({ ...prev, [key]: v }))}
                      />
                  </div>
                ))}
              </div>
            </Card>

            <Modal
              open={notificationsCenterOpen}
              onClose={() => setNotificationsCenterOpen(false)}
              title="Centro de notificaciones operativas"
              width={1080}
              overlayStyle={{
                background: 'linear-gradient(180deg, rgba(15,15,15,0.56) 0%, rgba(15,15,15,0.68) 100%)',
              }}
            >
              <div className="p-6 space-y-5">
                <div className="rounded-[22px] border px-5 py-5" style={{ borderColor: 'rgba(255,255,255,0.08)', background: 'linear-gradient(145deg, rgba(255,255,255,0.96) 0%, rgba(245,243,239,0.94) 100%)', boxShadow: 'var(--shadow-xl)' }}>
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>Panel unificado</p>
                      <h2 className="mt-2 text-[24px] font-black leading-tight" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
                        Atiende alertas, cocina y cobros sin salir de configuración.
                      </h2>
                      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        Este centro te deja revisar el origen de cada aviso y cargar el contexto exacto en POS, Mesas o Cocina para actuar sin buscar manualmente la mesa o la cuenta.
                      </p>
                    </div>
                    <Badge variant={notificationsTotal > 0 ? 'warning' : 'success'}>{notificationsTotal} acciones activas</Badge>
                  </div>

                  <div className="mt-5 grid gap-3 md:grid-cols-3">
                    <div className="rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'rgba(255,255,255,0.72)' }}>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em]'" style={{ color: 'var(--text-muted)' }}>Solicitudes QR</p>
                      <p className="mt-2 text-[26px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{serviceAlerts.length}</p>
                      <p className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>Atención, cuenta o pedidos creados por cliente</p>
                    </div>
                    <div className="rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'rgba(255,255,255,0.72)' }}>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Pedidos listos</p>
                      <p className="mt-2 text-[26px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{readyOrders.length}</p>
                      <p className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>Saltan directo a cocina para entrega</p>
                    </div>
                    <div className="rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'rgba(255,255,255,0.72)' }}>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Cobros pendientes</p>
                      <p className="mt-2 text-[26px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{payableOrders.length}</p>
                      <p className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>Carga inmediata del pedido en POS</p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 xl:grid-cols-[1.04fr_0.96fr]">
                  <Card>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Cobros por atender</p>
                          <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Carga el pedido correcto en POS con mesa y cuenta seleccionadas.</p>
                        </div>
                        <Badge variant={payableOrders.length > 0 ? 'warning' : 'muted'}>{payableOrders.length} abiertas</Badge>
                      </div>

                      {payableOrders.length === 0 ? (
                        <div className="rounded-[14px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                          <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay cuentas marcadas como por cobrar en este momento.</p>
                        </div>
                      ) : payableOrders.map((order) => (
                        <div key={order.id} className="rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                                Pedido #{order.number} · {order.accountLabel}
                              </p>
                              <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                {order.tableNumber ? `Mesa ${String(order.tableNumber).padStart(2, '0')}` : 'Sin mesa'} · {order.waiter || 'Sin mesero asignado'} · {order.guests} comensales
                              </p>
                            </div>
                            <Badge variant="warning">{formatCurrency(order.total)}</Badge>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Button variant="primary" size="sm" onClick={() => handleOpenPayableOrder(order.id, order.tableId)}>
                              Cargar para cobrar
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setScreen('pos')}>
                              Ir al POS
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <div className="space-y-4">
                    <Card>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Solicitudes activas</p>
                            <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Resuelve o abre el contexto exacto de cada alerta.</p>
                          </div>
                          <Badge variant={serviceAlerts.length > 0 ? 'info' : 'muted'}>{serviceAlerts.length}</Badge>
                        </div>

                        {serviceAlerts.length === 0 ? (
                          <div className="rounded-[14px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                            <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay alertas operativas abiertas.</p>
                          </div>
                        ) : serviceAlerts.map((alert) => (
                          <div key={alert.id} className="rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                            <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{alert.message}</p>
                            <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {alert.tableNumber ? `Mesa ${String(alert.tableNumber).padStart(2, '0')}` : 'Mesa sin contexto'} · {alert.type === 'account' ? 'Solicitud de cuenta' : alert.type === 'customer-order' ? 'Pedido desde QR' : 'Solicitud de atención'}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <Button variant="outline" size="sm" onClick={() => handleOpenAlertContext({ tableId: alert.tableId, orderId: alert.orderId, type: alert.type })}>
                                Abrir contexto
                              </Button>
                              <Button variant="ghost" size="sm" disabled={isSyncingOperations} onClick={() => { void resolveAlert(alert.id); }}>
                                Resolver alerta
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>

                    <Card>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Cocina lista</p>
                            <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Abre el flujo de entrega con el pedido ya localizado.</p>
                          </div>
                          <Badge variant={readyOrders.length > 0 ? 'accent' : 'muted'}>{readyOrders.length}</Badge>
                        </div>

                        {readyOrders.length === 0 ? (
                          <div className="rounded-[14px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                            <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>No hay pedidos marcados como listos para entregar.</p>
                          </div>
                        ) : readyOrders.map((order) => (
                          <div key={order.id} className="rounded-[16px] border px-4 py-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                                  Pedido #{order.number} · {order.accountLabel}
                                </p>
                                <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                  {order.tableNumber ? `Mesa ${String(order.tableNumber).padStart(2, '0')}` : 'Sin mesa'} · {order.items.length} líneas · {order.waiter || 'Sin mesero asignado'}
                                </p>
                              </div>
                              <Badge variant="accent">Listo</Badge>
                            </div>
                            <div className="mt-3 flex gap-2">
                              <Button variant="outline" size="sm" onClick={() => handleOpenReadyOrder(order.id, order.tableId)}>
                                Abrir en cocina
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setNotificationsCenterOpen(false)}>Cerrar</Button>
                </div>
              </div>
            </Modal>
          </div>
        )}

        {activeSection === 'account' && (
          <div className="max-w-xl space-y-6">
            <h1 className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Cuenta</h1>
            <Card>
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full flex items-center justify-center font-bold text-[20px]"
                  style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>AF</div>
                <div>
                  <p className="font-bold text-[16px]" style={{ color: 'var(--text-primary)' }}>{session?.user.name ?? 'Sin sesión'}</p>
                  <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>{session?.user.role ?? 'sin rol'} · {session?.user.email ?? 'sin correo'}</p>
                </div>
              </div>
              <div className="space-y-4">
                <Input label="Nombre completo" defaultValue="Albert Ferrero" />
                <Input label="Correo" defaultValue="albert@ristorante.it" />
                <Divider label="Seguridad" />
                <Input label="Contraseña actual" type="password" placeholder="••••••••" />
                <Input label="Nueva contraseña" type="password" placeholder="••••••••" />
              </div>
            </Card>
            <div className="flex gap-2">
              <Button variant="primary">Guardar cuenta</Button>
              <Button variant="danger" onClick={() => { void signOut(); }}>Cerrar sesión</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
