import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CATEGORIES, MENU_ITEMS } from './data';
import {
  addMenuCategory,
  deleteMenuCategory,
  deleteMenuItem,
  fetchMenuCatalog,
  reorderMenuCategories,
  reorderMenuItems,
  resetMenuCatalog,
  saveMenuCategory,
  saveMenuItem,
  type MenuCatalogPayload,
} from './menu-api';
import { useNotifications } from './notifications';
import type { Category, MenuCategory, MenuItem } from './types';

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=220&h=150&fit=crop&auto=format';

const DEFAULT_CATEGORIES: MenuCategory[] = CATEGORIES.map((category, index) => ({
  ...category,
  sortOrder: index,
}));

const DEFAULT_ITEMS: MenuItem[] = MENU_ITEMS.map((item, index) => ({
  ...item,
  sortOrder: index,
}));

export interface MenuDraft {
  id?: string;
  name: string;
  description: string;
  category: Category;
  price: string;
  originalPrice: string;
  image: string;
  tags: string;
  popular: boolean;
}

interface MenuContextValue {
  menuItems: MenuItem[];
  categories: MenuCategory[];
  databasePath: string | null;
  isLoading: boolean;
  isSyncing: boolean;
  backendMessage: string | null;
  usingFallbackData: boolean;
  createEmptyDraft: () => MenuDraft;
  createDraftFromItem: (item: MenuItem) => MenuDraft;
  saveDraft: (draft: MenuDraft) => Promise<{ ok: boolean; message: string }>;
  addCategory: (input: { label: string; emoji: string }) => Promise<{ ok: boolean; message: string }>;
  updateCategory: (id: string, input: { label: string; emoji: string }) => Promise<{ ok: boolean; message: string }>;
  removeCategory: (id: string) => Promise<{ ok: boolean; message: string }>;
  reorderCategories: (orderedIds: string[]) => Promise<{ ok: boolean; message: string }>;
  reorderItems: (orderedIds: string[]) => Promise<{ ok: boolean; message: string }>;
  deleteItem: (id: string) => Promise<{ ok: boolean; message: string }>;
  resetMenu: () => Promise<{ ok: boolean; message: string }>;
}

const MenuContext = createContext<MenuContextValue | null>(null);

function normalizeTags(tags: string) {
  return tags
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function parseCopInput(value: string) {
  const digitsOnly = value.replace(/[^\d]/g, '');
  const numericValue = Number.parseInt(digitsOnly || '0', 10);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function buildItemFromDraft(draft: MenuDraft): MenuItem {
  const numericPrice = parseCopInput(draft.price);
  const numericOriginalPrice = parseCopInput(draft.originalPrice);

  return {
    id: draft.id ?? `menu-${Date.now()}`,
    name: draft.name.trim(),
    description: draft.description.trim(),
    category: draft.category,
    price: numericPrice,
    originalPrice: draft.originalPrice.trim() !== '' && numericOriginalPrice > 0 ? numericOriginalPrice : undefined,
    image: draft.image.trim() || FALLBACK_IMAGE,
    tags: normalizeTags(draft.tags),
    popular: draft.popular,
    sortOrder: 0,
  };
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return 'No se pudo conectar con la base SQLite local.';
}

export function MenuProvider({ children }: { children: ReactNode }) {
  const { notifyResult } = useNotifications();
  const [menuItems, setMenuItems] = useState<MenuItem[]>(DEFAULT_ITEMS);
  const [categories, setCategories] = useState<MenuCategory[]>(DEFAULT_CATEGORIES);
  const [databasePath, setDatabasePath] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [backendMessage, setBackendMessage] = useState<string | null>(null);
  const [usingFallbackData, setUsingFallbackData] = useState(false);

  const applyCatalog = (catalog: MenuCatalogPayload) => {
    setMenuItems(catalog.menuItems);
    setCategories(catalog.categories);
    setDatabasePath(catalog.databasePath);
    setUsingFallbackData(false);
    setBackendMessage(null);
  };

  useEffect(() => {
    let cancelled = false;

    const loadCatalog = async () => {
      setIsLoading(true);
      try {
        const catalog = await fetchMenuCatalog();
        if (!cancelled) {
          applyCatalog(catalog);
        }
      } catch (error) {
        if (!cancelled) {
          setDatabasePath(null);
          setUsingFallbackData(true);
          setBackendMessage(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadCatalog();

    return () => {
      cancelled = true;
    };
  }, []);

  const runMutation = async (operation: () => Promise<{ message: string; catalog: MenuCatalogPayload }>) => {
    setIsSyncing(true);
    try {
      const result = await operation();
      applyCatalog(result.catalog);
      const outcome = { ok: true, message: result.message };
      notifyResult(outcome, { successTitle: 'Catálogo actualizado' });
      return outcome;
    } catch (error) {
      const message = getErrorMessage(error);
      setBackendMessage(message);
      const outcome = { ok: false, message };
      notifyResult(outcome, { errorTitle: 'Error en catálogo' });
      return outcome;
    } finally {
      setIsSyncing(false);
    }
  };

  const rejectValidation = (message: string) => {
    const outcome = { ok: false, message };
    notifyResult(outcome, { errorTitle: 'Dato requerido' });
    return outcome;
  };

  const value = useMemo<MenuContextValue>(() => ({
    menuItems,
    categories,
    databasePath,
    isLoading,
    isSyncing,
    backendMessage,
    usingFallbackData,
    createEmptyDraft: () => ({
      name: '',
      description: '',
      category: categories[0]?.id ?? 'general',
      price: '',
      originalPrice: '',
      image: '',
      tags: '',
      popular: false,
    }),
    createDraftFromItem: (item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      category: item.category,
      price: item.price.toString(),
      originalPrice: item.originalPrice?.toString() ?? '',
      image: item.image,
      tags: item.tags?.join(', ') ?? '',
      popular: !!item.popular,
    }),
    saveDraft: async (draft) => {
      if (!draft.name.trim()) {
        return rejectValidation('El nombre del plato es obligatorio.');
      }
      if (!draft.description.trim()) {
        return rejectValidation('La descripción o características son obligatorias.');
      }
      if (!draft.price.trim() || parseCopInput(draft.price) <= 0) {
        return rejectValidation('Debes ingresar un precio válido.');
      }

      const nextItem = buildItemFromDraft(draft);
      return runMutation(() => saveMenuItem(nextItem, Boolean(draft.id)));
    },
    addCategory: async ({ label, emoji }) => {
      if (!label.trim()) {
        return rejectValidation('El nombre de la categoría es obligatorio.');
      }
      return runMutation(() => addMenuCategory({ label: label.trim(), emoji: emoji.trim() || '🍽️' }));
    },
    updateCategory: async (id, { label, emoji }) => {
      if (!label.trim()) {
        return rejectValidation('El nombre de la categoría es obligatorio.');
      }
      return runMutation(() => saveMenuCategory(id, { label: label.trim(), emoji: emoji.trim() || '🍽️' }));
    },
    removeCategory: async (id) => runMutation(() => deleteMenuCategory(id)),
    reorderCategories: async (orderedIds) => runMutation(() => reorderMenuCategories(orderedIds)),
    reorderItems: async (orderedIds) => runMutation(() => reorderMenuItems(orderedIds)),
    deleteItem: async (id) => runMutation(() => deleteMenuItem(id)),
    resetMenu: async () => runMutation(() => resetMenuCatalog()),
  }), [backendMessage, categories, databasePath, isLoading, isSyncing, menuItems, usingFallbackData]);

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu() {
  const context = useContext(MenuContext);
  if (!context) {
    throw new Error('useMenu must be used inside MenuProvider');
  }
  return context;
}
