import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { playConfiguredNotificationSound, primeNotificationAudio } from './notification-sounds';

type NotificationTone = 'success' | 'error' | 'info';

interface NotifyOptions {
  title?: string;
  duration?: number;
}

interface NotificationContextValue {
  notify: (tone: NotificationTone, message: string, options?: NotifyOptions) => void;
  notifyResult: (result: { ok: boolean; message: string }, options?: { successTitle?: string; errorTitle?: string; duration?: number }) => void;
}

const MAX_NOTIFICATION_DURATION_MS = 4000;

function normalizeNotificationId(input: string) {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

function getNotificationDuration(tone: NotificationTone, requestedDuration?: number) {
  const fallbackDuration = tone === 'error' ? MAX_NOTIFICATION_DURATION_MS : 3200;
  if (!Number.isFinite(requestedDuration)) {
    return fallbackDuration;
  }

  return Math.min(MAX_NOTIFICATION_DURATION_MS, Math.max(1200, Math.round(requestedDuration ?? fallbackDuration)));
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

function getToastPalette(tone: NotificationTone) {
  if (tone === 'success') {
    return {
      accent: 'var(--success)',
      background: 'var(--bg-surface)',
      title: 'Acción completada',
    };
  }

  if (tone === 'error') {
    return {
      accent: 'var(--error)',
      background: 'var(--bg-surface)',
      title: 'No se pudo completar',
    };
  }

  return {
    accent: 'var(--info)',
    background: 'var(--bg-surface)',
    title: 'Aviso del sistema',
  };
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    return primeNotificationAudio();
  }, []);

  const value = useMemo<NotificationContextValue>(() => {
    const notify = (tone: NotificationTone, message: string, options?: NotifyOptions) => {
      const palette = getToastPalette(tone);
      const title = options?.title ?? palette.title;
      const toastId = normalizeNotificationId(`${tone}:${title}:${message}`);

      void playConfiguredNotificationSound({ dedupeKey: toastId });

      toast.custom((toastState) => (
        <div
          className="pointer-events-auto flex w-[min(360px,calc(100vw-1rem))] items-start gap-3 rounded-[18px] border px-4 py-3 shadow-lg"
          style={{
            background: palette.background,
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-lg)',
            opacity: toastState.visible ? 1 : 0,
            transform: toastState.visible ? 'translateY(0px) scale(1)' : 'translateY(-8px) scale(0.98)',
            transition: 'opacity 180ms ease, transform 180ms ease',
          }}
        >
          <span
            className="mt-0.5 h-2.5 w-2.5 flex-shrink-0 rounded-full"
            style={{ background: palette.accent }}
          />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: palette.accent }}>
              {title}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {message}
            </p>
          </div>
        </div>
      ), {
        id: toastId,
        duration: getNotificationDuration(tone, options?.duration),
        position: 'top-right',
      });
    };

    return {
      notify,
      notifyResult: (result, options) => {
        if (!result.message.trim()) {
          return;
        }

        if (result.ok) {
          toast.dismiss();
        }

        const tone: NotificationTone = result.ok ? 'success' : 'error';
        const title = result.ok ? options?.successTitle : options?.errorTitle;
        notify(tone, result.message, { title, duration: options?.duration });
      },
    };
  }, []);

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <Toaster gutter={10} containerStyle={{ top: 20, right: 20 }} />
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used inside NotificationProvider');
  }

  return context;
}