import type { OperationalSettings } from './types';
import { resolveApiBase } from './api-base';
import { getTerminalId } from './terminal-id';

class OperationalSettingsApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OperationalSettingsApiError';
  }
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