function isWaiterStandalonePathname(pathname: string) {
  return /(^|\/)waiter(?:\.html)?$/i.test(pathname);
}

function isKitchenStandalonePathname(pathname: string) {
  return /(^|\/)kitchen(?:\.html)?$/i.test(pathname);
}

export function resolveTerminalStorageKey() {
  if (typeof window === 'undefined') {
    return 'pos-terminal-id';
  }

  const appHint = document.documentElement.getAttribute('data-app');
  if (appHint === 'waiter' || isWaiterStandalonePathname(window.location.pathname)) {
    return 'waiter-terminal-id';
  }

  if (appHint === 'kitchen' || isKitchenStandalonePathname(window.location.pathname)) {
    return 'kitchen-terminal-id';
  }

  return 'pos-terminal-id';
}

export function getTerminalId(defaultTerminalId = 'terminal-admin') {
  if (typeof window === 'undefined') {
    return defaultTerminalId;
  }

  const storageKey = resolveTerminalStorageKey();
  const stored = window.localStorage.getItem(storageKey);
  if (stored?.trim()) {
    return stored;
  }

  const prefix = storageKey === 'waiter-terminal-id'
    ? 'waiter-terminal'
    : storageKey === 'kitchen-terminal-id'
      ? 'kitchen-terminal'
      : 'terminal';
  const created = `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
  window.localStorage.setItem(storageKey, created);
  return created;
}
