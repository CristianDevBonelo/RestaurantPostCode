import type { OperationalActor } from './types';

export type NotificationSoundId = 'off' | 'soft' | 'bell' | 'cash' | 'kitchen' | 'service' | 'urgent' | 'chime' | 'double' | 'table' | 'success' | 'low';
export type NotificationSoundMode = 'shared' | 'by-role';

export interface NotificationSoundConfig {
  enabled: boolean;
  mode: NotificationSoundMode;
  sharedSound: NotificationSoundId;
  roleSounds: Record<OperationalActor, NotificationSoundId>;
}

const STORAGE_KEY = 'resto-pos-notification-sounds-v1';
const EVENT_NAME = 'pos-notification-sounds-changed';
const CURRENT_ACTOR_KEY = 'resto-pos-current-actor-v1';
const DEFAULT_SOUND_CONFIG: NotificationSoundConfig = {
  enabled: true,
  mode: 'by-role',
  sharedSound: 'soft',
  roleSounds: {
    administrador: 'soft',
    mesero: 'service',
    cocina: 'kitchen',
    cajero: 'cash',
    contador: 'bell',
  },
};

const ACTORS: OperationalActor[] = ['administrador', 'mesero', 'cocina', 'cajero', 'contador'];
const SOUND_IDS: NotificationSoundId[] = ['off', 'soft', 'bell', 'cash', 'kitchen', 'service', 'urgent', 'chime', 'double', 'table', 'success', 'low'];

let sharedAudioContext: AudioContext | null = null;
let lastSoundKey = '';
let lastSoundAt = 0;

export const NOTIFICATION_SOUND_OPTIONS: Array<{ value: NotificationSoundId; label: string }> = [
  { value: 'off', label: 'Sin sonido' },
  { value: 'soft', label: 'Suave' },
  { value: 'bell', label: 'Campana' },
  { value: 'cash', label: 'Caja' },
  { value: 'kitchen', label: 'Cocina' },
  { value: 'service', label: 'Mesero' },
  { value: 'urgent', label: 'Urgente' },
  { value: 'chime', label: 'Cristal' },
  { value: 'double', label: 'Doble aviso' },
  { value: 'table', label: 'Mesa' },
  { value: 'success', label: 'Confirmación' },
  { value: 'low', label: 'Grave discreto' },
];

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

function normalizeSoundId(value: unknown): NotificationSoundId {
  return typeof value === 'string' && SOUND_IDS.includes(value as NotificationSoundId) ? value as NotificationSoundId : 'soft';
}

function normalizeConfig(input: unknown): NotificationSoundConfig {
  if (!input || typeof input !== 'object') {
    return { ...DEFAULT_SOUND_CONFIG, roleSounds: { ...DEFAULT_SOUND_CONFIG.roleSounds } };
  }

  const raw = input as Partial<NotificationSoundConfig>;
  const roleSounds = { ...DEFAULT_SOUND_CONFIG.roleSounds };
  const incomingRoleSounds = raw.roleSounds && typeof raw.roleSounds === 'object' ? raw.roleSounds : {};

  for (const actor of ACTORS) {
    roleSounds[actor] = normalizeSoundId((incomingRoleSounds as Partial<Record<OperationalActor, unknown>>)[actor]);
  }

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_SOUND_CONFIG.enabled,
    mode: raw.mode === 'shared' || raw.mode === 'by-role' ? raw.mode : DEFAULT_SOUND_CONFIG.mode,
    sharedSound: normalizeSoundId(raw.sharedSound),
    roleSounds,
  };
}

export function readNotificationSoundConfig(): NotificationSoundConfig {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_SOUND_CONFIG, roleSounds: { ...DEFAULT_SOUND_CONFIG.roleSounds } };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return normalizeConfig(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULT_SOUND_CONFIG, roleSounds: { ...DEFAULT_SOUND_CONFIG.roleSounds } };
  }
}

export function saveNotificationSoundConfig(config: NotificationSoundConfig) {
  if (typeof window === 'undefined') {
    return;
  }

  const normalized = normalizeConfig(config);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  window.dispatchEvent(new Event(EVENT_NAME));
}

export function subscribeNotificationSoundChanges(onChange: () => void) {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      onChange();
    }
  };

  const handleLocalEvent = () => onChange();

  window.addEventListener('storage', handleStorage);
  window.addEventListener(EVENT_NAME, handleLocalEvent);

  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(EVENT_NAME, handleLocalEvent);
  };
}

export function setCurrentNotificationActor(actor: OperationalActor) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(CURRENT_ACTOR_KEY, actor);
}

function readCurrentNotificationActor(): OperationalActor {
  if (typeof window === 'undefined') {
    return 'administrador';
  }

  const value = window.localStorage.getItem(CURRENT_ACTOR_KEY);
  return ACTORS.includes(value as OperationalActor) ? value as OperationalActor : 'administrador';
}

function getSequence(sound: NotificationSoundId) {
  if (sound === 'urgent') {
    return [
      { frequency: 1567.98, duration: 0.06, gain: 0.12, type: 'square' as OscillatorType },
      { frequency: 1174.66, duration: 0.06, gain: 0.1, type: 'square' as OscillatorType },
      { frequency: 1567.98, duration: 0.08, gain: 0.12, type: 'square' as OscillatorType },
      { frequency: 1174.66, duration: 0.12, gain: 0.1, type: 'square' as OscillatorType },
    ];
  }

  if (sound === 'cash') {
    return [
      { frequency: 880, duration: 0.07, gain: 0.09, type: 'square' as OscillatorType },
      { frequency: 1174.66, duration: 0.08, gain: 0.08, type: 'triangle' as OscillatorType },
      { frequency: 1567.98, duration: 0.12, gain: 0.1, type: 'triangle' as OscillatorType },
    ];
  }

  if (sound === 'kitchen') {
    return [
      { frequency: 523.25, duration: 0.12, gain: 0.11, type: 'sawtooth' as OscillatorType },
      { frequency: 659.25, duration: 0.12, gain: 0.09, type: 'sawtooth' as OscillatorType },
    ];
  }

  if (sound === 'service') {
    return [
      { frequency: 1318.51, duration: 0.09, gain: 0.1, type: 'triangle' as OscillatorType },
      { frequency: 1567.98, duration: 0.09, gain: 0.09, type: 'triangle' as OscillatorType },
      { frequency: 1318.51, duration: 0.18, gain: 0.11, type: 'triangle' as OscillatorType },
    ];
  }

  if (sound === 'bell') {
    return [
      { frequency: 987.77, duration: 0.16, gain: 0.08, type: 'sine' as OscillatorType },
      { frequency: 1975.53, duration: 0.2, gain: 0.04, type: 'sine' as OscillatorType },
    ];
  }

  if (sound === 'chime') {
    return [
      { frequency: 1760, duration: 0.14, gain: 0.07, type: 'sine' as OscillatorType },
      { frequency: 2637.02, duration: 0.2, gain: 0.04, type: 'sine' as OscillatorType },
    ];
  }

  if (sound === 'double') {
    return [
      { frequency: 1046.5, duration: 0.08, gain: 0.08, type: 'triangle' as OscillatorType },
      { frequency: 1046.5, duration: 0.08, gain: 0.08, type: 'triangle' as OscillatorType },
      { frequency: 1396.91, duration: 0.12, gain: 0.09, type: 'triangle' as OscillatorType },
    ];
  }

  if (sound === 'table') {
    return [
      { frequency: 698.46, duration: 0.1, gain: 0.09, type: 'sine' as OscillatorType },
      { frequency: 880, duration: 0.1, gain: 0.09, type: 'sine' as OscillatorType },
      { frequency: 698.46, duration: 0.1, gain: 0.08, type: 'sine' as OscillatorType },
    ];
  }

  if (sound === 'success') {
    return [
      { frequency: 783.99, duration: 0.08, gain: 0.07, type: 'triangle' as OscillatorType },
      { frequency: 987.77, duration: 0.1, gain: 0.08, type: 'triangle' as OscillatorType },
      { frequency: 1318.51, duration: 0.16, gain: 0.08, type: 'triangle' as OscillatorType },
    ];
  }

  if (sound === 'low') {
    return [
      { frequency: 392, duration: 0.16, gain: 0.08, type: 'sine' as OscillatorType },
      { frequency: 523.25, duration: 0.18, gain: 0.07, type: 'sine' as OscillatorType },
    ];
  }

  return [
    { frequency: 1046.5, duration: 0.08, gain: 0.07, type: 'sine' as OscillatorType },
    { frequency: 1318.51, duration: 0.12, gain: 0.08, type: 'sine' as OscillatorType },
  ];
}

export function primeNotificationAudio() {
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

export async function playConfiguredNotificationSound(input?: { actor?: OperationalActor; dedupeKey?: string; sound?: NotificationSoundId }) {
  const config = readNotificationSoundConfig();
  if (!config.enabled) {
    return;
  }

  const actor = input?.actor ?? readCurrentNotificationActor();
  const sound = input?.sound ?? (config.mode === 'shared' ? config.sharedSound : config.roleSounds[actor]);
  if (sound === 'off') {
    return;
  }

  const dedupeKey = input?.dedupeKey ?? `${actor}:${sound}`;
  const now = Date.now();
  if (dedupeKey === lastSoundKey && now - lastSoundAt < 1200) {
    return;
  }
  lastSoundKey = dedupeKey;
  lastSoundAt = now;

  const context = resolveAudioContext();
  if (!context) {
    return;
  }

  if (context.state === 'suspended') {
    await context.resume().catch(() => undefined);
  }

  let cursor = context.currentTime + 0.01;
  for (const tone of getSequence(sound)) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = tone.type;
    oscillator.frequency.setValueAtTime(tone.frequency, cursor);
    gain.gain.setValueAtTime(0.0001, cursor);
    gain.gain.exponentialRampToValueAtTime(tone.gain, cursor + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, cursor + tone.duration);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(cursor);
    oscillator.stop(cursor + tone.duration + 0.03);
    cursor += tone.duration + 0.04;
  }
}
