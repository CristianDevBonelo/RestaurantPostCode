import type { OperationalSettings } from './types';

class OperationalSettingsApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OperationalSettingsApiError';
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
    throw new OperationalSettingsApiError(`No se pudo conectar con la API local para ${actionLabel}.`);
  }

  const raw = await response.text();
  let body: ({ message?: string } & T) | undefined;

  try {
    body = raw ? JSON.parse(raw) as ({ message?: string } & T) : {} as ({ message?: string } & T);
  } catch {
    throw new OperationalSettingsApiError(`La API local devolvió una respuesta inválida al ${actionLabel}.`);
  }

  if (!response.ok) {
    throw new OperationalSettingsApiError(body?.message ?? `No se pudo completar la operación: ${actionLabel}.`);
  }

  return body as T;
}

export async function fetchOperationalSettings() {
  return request<OperationalSettings>('/settings', 'cargar la configuración operativa');
}

export async function saveOperationalSettings(settings: OperationalSettings) {
  return request<OperationalSettings>('/settings', 'guardar la configuración operativa', {
    method: 'PATCH',
    body: JSON.stringify(settings),
  });
}