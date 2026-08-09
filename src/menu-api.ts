import type { MenuCategory, MenuItem } from './types';

interface CatalogResponseBody {
  categories: MenuCategory[];
  menuItems: MenuItem[];
  storage?: {
    databasePath?: string;
  };
}

interface MutationResponseBody extends CatalogResponseBody {
  message: string;
}

export interface MenuCatalogPayload {
  categories: MenuCategory[];
  menuItems: MenuItem[];
  databasePath: string | null;
}

export class MenuApiError extends Error {
  statusCode?: number;
  actionLabel: string;

  constructor(message: string, actionLabel: string, statusCode?: number) {
    super(message);
    this.name = 'MenuApiError';
    this.actionLabel = actionLabel;
    this.statusCode = statusCode;
  }
}

function resolveApiBase() {
  if (typeof window === 'undefined') {
    return 'http://127.0.0.1:3456/api';
  }

  const envBase = import.meta.env.VITE_MENU_API_URL;
  if (typeof envBase === 'string' && envBase.trim()) {
    return envBase.replace(/\/$/, '');
  }

  return 'http://127.0.0.1:3456/api';
}

const API_BASE = resolveApiBase();

function buildFriendlyErrorMessage(actionLabel: string, statusCode?: number, backendMessage?: string) {
  if (statusCode === 400) {
    return backendMessage || `No se pudo completar la operación: ${actionLabel}. Revisa los datos ingresados e intenta nuevamente.`;
  }

  if (statusCode === 404) {
    return `No se encontró el servicio local para ${actionLabel}. Verifica que la API SQLite esté ejecutándose con npm run api o npm run dev:full.`;
  }

  if (statusCode === 409) {
    return backendMessage || `La operación ${actionLabel} entró en conflicto con los datos actuales del catálogo.`;
  }

  if (statusCode === 422) {
    return backendMessage || `El backend rechazó la operación ${actionLabel} por datos incompletos o inválidos.`;
  }

  if (typeof statusCode === 'number' && statusCode >= 500) {
    return `El backend local tuvo un error interno al intentar ${actionLabel}. Revisa la terminal de la API y vuelve a intentarlo.`;
  }

  return backendMessage || `No se pudo completar la operación: ${actionLabel}.`;
}

function normalizeCatalog(payload: CatalogResponseBody): MenuCatalogPayload {
  return {
    categories: [...payload.categories].sort((left, right) => left.sortOrder - right.sortOrder),
    menuItems: [...payload.menuItems].sort((left, right) => left.sortOrder - right.sortOrder),
    databasePath: payload.storage?.databasePath ?? null,
  };
}

async function request<T>(path: string, actionLabel: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      ...init,
    });
  } catch {
    throw new MenuApiError(
      `No se pudo conectar con la API SQLite local para ${actionLabel}. Verifica que esté ejecutándose en este PC con npm run api o npm run dev:full.`,
      actionLabel,
    );
  }

  const raw = await response.text();
  let body = {} as { message?: string } & T;

  if (raw) {
    try {
      body = JSON.parse(raw) as { message?: string } & T;
    } catch {
      body = {} as { message?: string } & T;
    }
  }
  if (!response.ok) {
    throw new MenuApiError(buildFriendlyErrorMessage(actionLabel, response.status, body.message), actionLabel, response.status);
  }

  return body as T;
}

export async function fetchMenuCatalog() {
  const response = await request<CatalogResponseBody>('/catalog', 'cargar el catálogo');
  return normalizeCatalog(response);
}

export async function saveMenuItem(item: MenuItem, isUpdate: boolean) {
  const method = isUpdate ? 'PUT' : 'POST';
  const path = method === 'POST' ? '/items' : `/items/${item.id}`;
  const actionLabel = isUpdate ? `guardar cambios del plato "${item.name}"` : `crear el plato "${item.name}"`;
  const response = await request<MutationResponseBody>(path, actionLabel, {
    method,
    body: JSON.stringify(item),
  });

  return {
    message: response.message,
    catalog: normalizeCatalog(response),
  };
}

export async function deleteMenuItem(id: string) {
  const response = await request<MutationResponseBody>(`/items/${id}`, 'eliminar el plato seleccionado', { method: 'DELETE' });
  return {
    message: response.message,
    catalog: normalizeCatalog(response),
  };
}

export async function addMenuCategory(input: { label: string; emoji: string }) {
  const response = await request<MutationResponseBody>('/categories', `crear la categoría "${input.label}"`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return {
    message: response.message,
    catalog: normalizeCatalog(response),
  };
}

export async function saveMenuCategory(id: string, input: { label: string; emoji: string }) {
  const response = await request<MutationResponseBody>(`/categories/${id}`, `guardar cambios de la categoría "${input.label}"`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return {
    message: response.message,
    catalog: normalizeCatalog(response),
  };
}

export async function deleteMenuCategory(id: string) {
  const response = await request<MutationResponseBody>(`/categories/${id}`, 'eliminar la categoría seleccionada', {
    method: 'DELETE',
  });
  return {
    message: response.message,
    catalog: normalizeCatalog(response),
  };
}

export async function reorderMenuCategories(orderedIds: string[]) {
  const response = await request<MutationResponseBody>('/categories/reorder', 'reordenar categorías', {
    method: 'POST',
    body: JSON.stringify({ orderedIds }),
  });
  return {
    message: response.message,
    catalog: normalizeCatalog(response),
  };
}

export async function reorderMenuItems(orderedIds: string[]) {
  const response = await request<MutationResponseBody>('/items/reorder', 'reordenar platos del catálogo', {
    method: 'POST',
    body: JSON.stringify({ orderedIds }),
  });
  return {
    message: response.message,
    catalog: normalizeCatalog(response),
  };
}

export async function resetMenuCatalog() {
  const response = await request<MutationResponseBody>('/catalog/reset', 'restaurar el catálogo base', {
    method: 'POST',
  });
  return {
    message: response.message,
    catalog: normalizeCatalog(response),
  };
}