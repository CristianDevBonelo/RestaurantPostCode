import { Capacitor } from '@capacitor/core';

const MOBILE_API_BASE_STORAGE_KEY = 'resto-pos-mobile-api-base';
const DEFAULT_LOCAL_PORT = '3456';

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, '');
}

function buildBaseFromHost(hostname: string) {
  return `http://${hostname}:${DEFAULT_LOCAL_PORT}/api`;
}

function isPrivateIpv4Host(hostname: string) {
  if (/^127\./.test(hostname) || /^10\./.test(hostname) || /^192\.168\./.test(hostname)) {
    return true;
  }

  const match = hostname.match(/^172\.(\d{1,3})\./);
  if (!match) {
    return false;
  }

  const secondOctet = Number(match[1]);
  return secondOctet >= 16 && secondOctet <= 31;
}

function shouldUseDefaultLocalPort(rawInput: string, parsed: URL) {
  if (parsed.port || parsed.protocol === 'https:') {
    return false;
  }

  const normalizedInput = rawInput.trim().toLowerCase();
  const hostname = parsed.hostname.toLowerCase();

  if (!/^https?:\/\//.test(normalizedInput)) {
    return hostname === 'localhost' || hostname.endsWith('.local') || !hostname.includes('.') || isPrivateIpv4Host(hostname);
  }

  return hostname === 'localhost' || hostname.endsWith('.local') || isPrivateIpv4Host(hostname);
}

export function normalizeApiBase(input: string) {
  const raw = input.trim();
  if (!raw) {
    return '';
  }

  const withProtocol = /^https?:\/\//i.test(raw)
    ? raw
    : `${raw.toLowerCase().includes('trycloudflare.com') ? 'https' : 'http'}://${raw}`;
  const parsed = new URL(withProtocol);
  const normalizedPath = parsed.pathname.replace(/\/+$/, '');
  const apiPathIndex = normalizedPath.toLowerCase().indexOf('/api');

  if (!normalizedPath || normalizedPath === '/') {
    parsed.pathname = '/api';
  } else if (apiPathIndex >= 0) {
    parsed.pathname = normalizedPath.slice(0, apiPathIndex + 4);
  } else {
    parsed.pathname = `${normalizedPath}/api`;
  }
  parsed.search = '';
  parsed.hash = '';

  if (shouldUseDefaultLocalPort(raw, parsed)) {
    parsed.port = DEFAULT_LOCAL_PORT;
  }

  return trimTrailingSlash(parsed.toString());
}

export function getStoredMobileApiBase() {
  if (typeof window === 'undefined') {
    return '';
  }

  return window.localStorage.getItem(MOBILE_API_BASE_STORAGE_KEY)?.trim() ?? '';
}

export function setStoredMobileApiBase(value: string) {
  if (typeof window === 'undefined') {
    return;
  }

  const normalized = normalizeApiBase(value);
  window.localStorage.setItem(MOBILE_API_BASE_STORAGE_KEY, normalized);
}

export function clearStoredMobileApiBase() {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.removeItem(MOBILE_API_BASE_STORAGE_KEY);
}

export function suggestLocalApiBase() {
  if (typeof window === 'undefined') {
    return 'http://127.0.0.1:3456/api';
  }

  if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
    return buildBaseFromHost(window.location.hostname || '127.0.0.1');
  }

  return 'http://127.0.0.1:3456/api';
}

export function resolveApiBase() {
  if (typeof window === 'undefined') {
    return 'http://127.0.0.1:3456/api';
  }

  const stored = getStoredMobileApiBase();
  if (stored) {
    return stored;
  }

  const envBase = import.meta.env.VITE_MENU_API_URL;
  if (typeof envBase === 'string' && envBase.trim()) {
    return trimTrailingSlash(envBase);
  }

  if (Capacitor.isNativePlatform()) {
    return 'http://127.0.0.1:3456/api';
  }

  if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
    return buildBaseFromHost(window.location.hostname || '127.0.0.1');
  }

  return 'http://127.0.0.1:3456/api';
}

export async function probeApiBase(input: string) {
  const base = normalizeApiBase(input);
  if (!base) {
    throw new Error('Ingresa la IP o URL del nodo local antes de probar la conexión.');
  }

  let response: Response;
  try {
    response = await fetch(`${base}/health`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch {
    throw new Error(`No fue posible conectar con ${base}. Verifica la URL, el firewall y si corresponde que el teléfono tenga acceso a la misma red local o al endpoint público.`);
  }

  if (!response.ok) {
    throw new Error(`El backend respondió con estado ${response.status}. Revisa que la API esté ejecutándose y accesible desde la red local o desde Internet.`);
  }

  return base;
}