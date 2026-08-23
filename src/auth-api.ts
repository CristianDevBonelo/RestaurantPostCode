import type { ActivationStatus, LocalRole, LocalSession, LocalUser, PermissionKey } from './types';
import { getTerminalId } from './terminal-id';
import { resolveApiBase } from './api-base';

interface SessionResponseBody {
  activation: ActivationStatus;
  session: LocalSession | null;
  users: LocalUser[];
  roles: LocalRole[];
  message?: string;
}

interface ActivationResponseBody extends SessionResponseBody {}

export class AuthApiError extends Error {
  statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'AuthApiError';
    this.statusCode = statusCode;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  const terminalId = getTerminalId();

  try {
    const apiBase = resolveApiBase();
    response = await fetch(`${apiBase}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        'x-pos-terminal-id': terminalId,
        ...(init?.headers ?? {}),
      },
      ...init,
    });
  } catch {
    throw new AuthApiError('No se pudo conectar con la sesión local del POS. Verifica que la API local esté ejecutándose.');
  }

  const raw = await response.text();
  let body = {} as { message?: string } & T;

  if (raw) {
    try {
      body = JSON.parse(raw) as { message?: string } & T;
    } catch {
      throw new AuthApiError('La API local devolvió una respuesta inválida al cargar la sesión operativa.');
    }
  }

  if (!response.ok) {
    throw new AuthApiError(body.message ?? 'No se pudo completar la operación de sesión local.', response.status);
  }

  return body as T;
}

export async function fetchLocalSession() {
  return request<SessionResponseBody>(`/session?terminalId=${encodeURIComponent(getTerminalId())}`);
}

export async function activateSystem(input: { activationCode: string }) {
  return request<ActivationResponseBody>('/activation/activate', {
    method: 'POST',
    body: JSON.stringify({
      activationCode: input.activationCode,
      terminalId: getTerminalId(),
    }),
  });
}

export async function loginLocalSession(input: { userId: string; pin: string }) {
  return request<SessionResponseBody>('/session/login', {
    method: 'POST',
    body: JSON.stringify({
      terminalId: getTerminalId(),
      userId: input.userId,
      pin: input.pin,
    }),
  });
}

export async function logoutLocalSession() {
  return request<SessionResponseBody>('/session/logout', {
    method: 'POST',
    body: JSON.stringify({
      terminalId: getTerminalId(),
    }),
  });
}

export async function updateLocalSessionProfile(input: { avatarUrl?: string }) {
  return request<SessionResponseBody>('/session/profile', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function createLocalRole(input: { name: string; actor: LocalRole['actor']; permissions: PermissionKey[] }) {
  return request<SessionResponseBody>('/roles', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function createLocalUser(input: { name: string; email: string; roleId: string; pin: string; shiftLabel?: string; avatarUrl?: string }) {
  return request<SessionResponseBody>('/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateLocalUser(userId: string, input: { name: string; email: string; roleId: string; pin?: string; status: LocalUser['status']; shiftLabel?: string; avatarUrl?: string }) {
  return request<SessionResponseBody>(`/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}