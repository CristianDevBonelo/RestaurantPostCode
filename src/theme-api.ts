import type { DesignThemeConfig, OperationsEventMessage } from './types';
import { resolveApiBase } from './api-base';
import { getTerminalId } from './terminal-id';

class ThemeApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ThemeApiError';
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
    throw new ThemeApiError(`No se pudo conectar con la API local para ${actionLabel}.`);
  }

  const raw = await response.text();
  let body: ({ message?: string } & T) | undefined;

  try {
    body = raw ? JSON.parse(raw) as ({ message?: string } & T) : {} as ({ message?: string } & T);
  } catch {
    throw new ThemeApiError(`La API local devolvió una respuesta inválida al ${actionLabel}.`);
  }

  if (!response.ok) {
    throw new ThemeApiError(body?.message ?? `No se pudo completar la operación: ${actionLabel}.`);
  }

  return body as T;
}

export async function fetchDesignTheme() {
  return request<DesignThemeConfig>('/design-theme', 'cargar el sistema de diseño');
}

export async function saveDesignTheme(config: DesignThemeConfig) {
  return request<DesignThemeConfig>('/design-theme', 'guardar el sistema de diseño', {
    method: 'PATCH',
    body: JSON.stringify(config),
  });
}

function resolveEventsUrl() {
  return resolveApiBase().replace(/\/api$/, '/api/events');
}

export function subscribeToThemeEvents(onMessage: (event: OperationsEventMessage) => void) {
  const source = new EventSource(resolveEventsUrl());

  source.addEventListener('operations-updated', (event) => {
    try {
      const payload = JSON.parse((event as MessageEvent<string>).data) as OperationsEventMessage;
      if (payload.type === 'design-theme-updated' || payload.type === 'connected') {
        onMessage(payload);
      }
    } catch {
      onMessage({ type: 'operations-updated', timestamp: new Date().toISOString() });
    }
  });

  return source;
}
