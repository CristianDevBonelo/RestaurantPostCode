import { Capacitor } from '@capacitor/core';
import { Haptics, NotificationType } from '@capacitor/haptics';
import type { WaiterAlert } from './waiter-api';
import type { ServiceAlert } from './types';

type AlertLike = Pick<ServiceAlert, 'type' | 'source' | 'message' | 'createdAt' | 'tableName' | 'tableNumber'> | WaiterAlert;
type AlertTone = 'incoming' | 'confirmation';

let sharedAudioContext: AudioContext | null = null;

function resolveAudioContext() {
  if (typeof window === 'undefined') {
    return null;
  }

  const Constructor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Constructor) {
    return null;
  }

  if (!sharedAudioContext) {
    sharedAudioContext = new Constructor();
  }

  return sharedAudioContext;
}

export function primeMobileAudio() {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  const unlock = () => {
    const context = resolveAudioContext();
    if (context?.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };

  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });

  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
}

async function playToneSequence(kind: AlertTone) {
  const context = resolveAudioContext();
  if (!context) {
    return;
  }

  if (context.state === 'suspended') {
    await context.resume().catch(() => undefined);
  }

  const sequence = kind === 'incoming'
    ? [
        { frequency: 1318.51, duration: 0.1, gain: 0.12 },
        { frequency: 1567.98, duration: 0.1, gain: 0.1 },
        { frequency: 1318.51, duration: 0.22, gain: 0.14 },
      ]
    : [
        { frequency: 1046.5, duration: 0.08, gain: 0.08 },
        { frequency: 1318.51, duration: 0.14, gain: 0.1 },
      ];

  let cursor = context.currentTime + 0.01;
  for (const tone of sequence) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(tone.frequency, cursor);
    gain.gain.setValueAtTime(0.0001, cursor);
    gain.gain.exponentialRampToValueAtTime(tone.gain, cursor + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, cursor + tone.duration);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(cursor);
    oscillator.stop(cursor + tone.duration + 0.03);
    cursor += tone.duration + 0.05;
  }
}

async function triggerHaptics(kind: AlertTone) {
  try {
    if (Capacitor.isNativePlatform()) {
      await Haptics.notification({
        type: kind === 'incoming' ? NotificationType.Warning : NotificationType.Success,
      });
      return;
    }
  } catch {
    // Ignore native haptics failures and fall back to web vibration when possible.
  }

  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(kind === 'incoming' ? [90, 60, 130] : [40, 30, 60]);
  }
}

export async function triggerMobileAlertFeedback(kind: AlertTone) {
  await triggerHaptics(kind);
}

export function getAlertVisualTone(alert: AlertLike) {
  if (alert.type === 'waiter') {
    return { badge: 'warning' as const, label: 'Llamado de mesa', priority: 'Alta prioridad' };
  }

  if (alert.type === 'account') {
    return { badge: 'accent' as const, label: 'Solicitud de cobro', priority: 'Caja requerida' };
  }

  return { badge: 'info' as const, label: 'Pedido desde QR', priority: 'Nueva orden' };
}

export function formatAlertLocation(alert: AlertLike) {
  if (alert.tableName?.trim()) {
    return alert.tableName.trim();
  }

  if (typeof alert.tableNumber === 'number') {
    return `Mesa ${String(alert.tableNumber).padStart(2, '0')}`;
  }

  return 'Servicio general';
}

export function formatAlertAge(value: string) {
  const deltaMs = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.round(deltaMs / 60000));
  if (minutes < 1) {
    return 'Ahora mismo';
  }
  if (minutes < 60) {
    return `Hace ${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `Hace ${hours} h` : `Hace ${hours} h ${rest} min`;
}

export function sortOperationalAlerts<T extends AlertLike>(alerts: T[]) {
  const rank = (alert: AlertLike) => {
    if (alert.type === 'waiter') {
      return 0;
    }
    if (alert.type === 'account') {
      return 1;
    }
    return 2;
  };

  return [...alerts].sort((left, right) => {
    const rankDelta = rank(left) - rank(right);
    if (rankDelta !== 0) {
      return rankDelta;
    }
    return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
  });
}