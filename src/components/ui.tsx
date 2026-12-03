import { useEffect, useId, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from 'react';

/* ═══════════════════════════════════════════════════════════
   DS BUTTON
   variants: primary | secondary | ghost | outline | danger
   sizes: sm | md | lg
   ═══════════════════════════════════════════════════════════ */

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger' | 'accent';
type BtnSize = 'xs' | 'sm' | 'md' | 'lg';

const btnBase = 'inline-flex items-center justify-center gap-2 font-medium cursor-pointer border transition-all duration-150 select-none whitespace-nowrap touch-manipulation';

const btnVariants: Record<BtnVariant, string> = {
  primary:   'border-transparent',
  secondary: 'border-transparent',
  ghost:     'border-transparent',
  outline:   'bg-transparent',
  danger:    'border-transparent',
  accent:    'border-transparent',
};

const btnSizes: Record<BtnSize, string> = {
  xs: 'px-2.5 py-1 text-[11px] rounded-[9px]',
  sm: 'px-3 py-1.5 text-[13px] rounded-[9px]',
  md: 'px-4 py-2 text-[14px] rounded-[11px]',
  lg: 'px-5 py-2.5 text-[15px] rounded-[11px]',
};

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant;
  size?: BtnSize;
  children: ReactNode;
  fullWidth?: boolean;
  loading?: boolean;
}

export function Button({ variant = 'primary', size = 'md', children, fullWidth, loading, style, ...rest }: BtnProps) {
  const minHeight = size === 'xs' ? 32 : size === 'sm' ? 40 : 44;
  const variantStyle: React.CSSProperties =
    variant === 'primary'   ? { background: 'var(--accent-subtle)', color: 'var(--accent)', borderColor: 'color-mix(in srgb, var(--accent) 32%, transparent)' } :
    variant === 'accent'    ? { background: 'var(--accent-subtle)', color: 'var(--accent)', borderColor: 'color-mix(in srgb, var(--accent) 32%, transparent)' } :
    variant === 'secondary' ? { background: 'var(--bg-hover)', color: 'var(--text-secondary)', borderColor: 'var(--border-strong)' } :
    variant === 'ghost'     ? { background: 'var(--bg-hover)', color: 'var(--text-secondary)', borderColor: 'var(--border)' } :
    variant === 'outline'   ? { background: 'var(--accent-subtle)', color: 'var(--accent)', borderColor: 'color-mix(in srgb, var(--accent) 32%, transparent)' } :
    variant === 'danger'    ? { background: 'var(--error-bg)', color: 'var(--error)', borderColor: 'color-mix(in srgb, var(--error) 32%, transparent)' } :
    {};

  return (
    <button
      className={`${btnBase} ${btnVariants[variant]} ${btnSizes[size]} ${fullWidth ? 'w-full' : ''} ${rest.disabled || loading ? 'opacity-50 cursor-not-allowed' : 'hover:brightness-110'}`}
      style={{
        borderRadius: 'var(--button-radius)',
        fontWeight: 'var(--button-font-weight)',
        letterSpacing: 'var(--button-letter-spacing)',
        textTransform: 'var(--button-text-transform)',
        boxShadow: 'var(--button-shadow)',
        minHeight,
        ...variantStyle,
        ...style,
      }}
      disabled={rest.disabled || loading}
      {...rest}
    >
      {loading && <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />}
      {children}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════
   DS BADGE
   ═══════════════════════════════════════════════════════════ */

type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'muted' | 'accent';

interface BadgeProps { variant?: BadgeVariant; children: ReactNode; dot?: boolean; size?: 'sm' | 'md'; }

export function Badge({ variant = 'muted', children, dot, size = 'md' }: BadgeProps) {
  const s: React.CSSProperties =
    variant === 'success' ? { background: 'var(--success-bg)', color: 'var(--success)' } :
    variant === 'warning' ? { background: 'var(--warning-bg)', color: 'var(--warning)' } :
    variant === 'error'   ? { background: 'var(--error-bg)', color: 'var(--error)' } :
    variant === 'info'    ? { background: 'var(--info-bg)', color: 'var(--info)' } :
    variant === 'accent'  ? { background: 'var(--accent-subtle)', color: 'var(--accent)' } :
    { background: 'var(--bg-card)', color: 'var(--text-secondary)' };

  return (
    <span className={`inline-flex items-center gap-1 border border-transparent ${size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'}`} style={{
      borderRadius: 'var(--badge-radius)',
      fontWeight: 'var(--badge-font-weight)',
      letterSpacing: 'var(--badge-letter-spacing)',
      ...s,
    }}>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      <span style={{ fontFamily: 'var(--font-mono)' }}>{children}</span>
    </span>
  );
}

/* ═══════════════════════════════════════════════════════════
   DS INPUT
   ═══════════════════════════════════════════════════════════ */

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: ReactNode;
  label?: string;
  error?: string;
  helper?: string;
}

export function Input({ icon, label, error, helper, className = '', style, ...rest }: InputProps) {
  const inputId = useId();

  return (
    <div className="flex flex-col gap-1">
      {label && <label htmlFor={inputId} className="text-[12px] font-medium" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{label}</label>}
      <div className="relative">
        {icon && <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-muted)' }}>{icon}</span>}
        <input
          id={inputId}
          className={`w-full border text-[14px] outline-none focus:ring-2 transition-all duration-150 ${icon ? 'pl-9' : ''} ${className}`}
          style={{
            background: 'var(--bg-input)',
            border: `${error ? '1px' : 'var(--input-border-width)'} solid ${error ? 'var(--error)' : 'var(--border)'}`,
            color: 'var(--text-primary)',
            minHeight: 40,
            borderRadius: 'var(--input-radius)',
            paddingTop: 'var(--input-padding-y)',
            paddingBottom: 'var(--input-padding-y)',
            paddingRight: 'var(--input-padding-x)',
            paddingLeft: icon ? '2.25rem' : 'var(--input-padding-x)',
            '--tw-ring-color': 'var(--accent-subtle)',
            ...style,
          } as React.CSSProperties}
          {...rest}
        />
      </div>
      {error  && <p className="text-[11px]" style={{ color: 'var(--error)' }}>{error}</p>}
      {helper && !error && <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{helper}</p>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DS CARD
   ═══════════════════════════════════════════════════════════ */

interface CardProps { children: ReactNode; className?: string; style?: React.CSSProperties; padding?: 'none' | 'sm' | 'md' | 'lg'; onClick?: () => void; }

export function Card({ children, className = '', style, padding = 'md', onClick }: CardProps) {
  const padMap = { none: '', sm: 'p-3', md: 'p-4', lg: 'p-6' };
  return (
    <div
      className={`border ${padMap[padding]} ${onClick ? 'cursor-pointer transition-all duration-150 hover:-translate-y-0.5' : ''} ${className}`}
      style={{
        background: 'var(--bg-card)',
        borderColor: 'var(--border)',
        borderWidth: 'var(--card-border-width)',
        borderRadius: 'var(--card-radius)',
        boxShadow: 'var(--card-shadow)',
        backdropFilter: 'blur(16px) saturate(140%)',
        ...style,
      }}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DS STAT CARD
   ═══════════════════════════════════════════════════════════ */

interface StatCardProps { label: string; value: string; change?: string; positive?: boolean; icon?: ReactNode; accent?: boolean; }

export function StatCard({ label, value, change, positive, icon, accent }: StatCardProps) {
  return (
    <Card className="flex flex-col gap-3" style={accent ? { background: 'var(--accent-subtle)', borderColor: 'var(--accent-ring, var(--border))' } : {}}>
      <div className="flex items-start justify-between">
        <p className="text-[12px] font-medium uppercase tracking-wide" style={{ color: accent ? 'var(--accent)' : 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{label}</p>
        {icon && <span className="opacity-80" style={{ color: accent ? 'var(--accent)' : 'var(--text-muted)' }}>{icon}</span>}
      </div>
      <p className="text-[28px] font-bold leading-none tabular-nums" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{value}</p>
      {change && (
        <p className="text-[11px] font-medium" style={{ color: positive ? 'var(--success)' : 'var(--error)' }}>
          {positive ? '▲' : '▼'} {change}
        </p>
      )}
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════
   DS TOGGLE (SWITCH)
   ═══════════════════════════════════════════════════════════ */

interface ToggleProps { checked: boolean; onChange: (v: boolean) => void; label?: string; size?: 'sm' | 'md'; }

export function Toggle({ checked, onChange, label, size = 'md' }: ToggleProps) {
  const isSmall = size === 'sm';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="inline-flex min-h-[44px] items-center gap-2 cursor-pointer touch-manipulation"
      onClick={() => onChange(!checked)}
    >
      <span
        className={`relative rounded-full transition-colors duration-200 ${isSmall ? 'w-8 h-4' : 'w-10 h-5'}`}
        style={{ background: checked ? 'var(--accent)' : 'var(--border-strong)' }}
      >
        <div
          className={`absolute top-0.5 rounded-full bg-white shadow transition-transform duration-200 ${isSmall ? 'w-3 h-3' : 'w-4 h-4'}`}
          style={{ transform: `translateX(${checked ? (isSmall ? '18px' : '22px') : '2px'})` }}
        />
      </span>
      {label && <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>{label}</span>}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════
   DS AVATAR
   ═══════════════════════════════════════════════════════════ */

interface AvatarProps { src?: string; name?: string; size?: number; }

export function Avatar({ src, name, size = 32 }: AvatarProps) {
  const initials = name ? name.split(' ').map(p => p[0]).join('').slice(0,2).toUpperCase() : '?';
  return (
    <div className="rounded-full overflow-hidden flex items-center justify-center font-semibold text-[12px] flex-shrink-0"
      style={{ width: size, height: size, background: src ? 'transparent' : 'var(--accent)', color: 'var(--accent-fg)' }}>
      {src ? <img src={src} alt={name} className="w-full h-full object-cover" /> : initials}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DS DIVIDER
   ═══════════════════════════════════════════════════════════ */

export function Divider({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
      {label && <span className="text-[11px] uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>{label}</span>}
      <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DS MODAL OVERLAY
   ═══════════════════════════════════════════════════════════ */

interface ModalProps { open: boolean; onClose: () => void; title?: string; children: ReactNode; width?: number; overlayStyle?: React.CSSProperties; }

export function Modal({ open, onClose, title, children, width = 480, overlayStyle }: ModalProps) {
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto p-4"
      style={{ background: 'var(--bg-overlay)', backdropFilter: 'blur(12px)', ...overlayStyle }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="flex min-h-full items-center justify-center py-8" style={{ paddingTop: 'max(2rem, calc(env(safe-area-inset-top) + 1.5rem))', paddingBottom: 'max(2rem, calc(env(safe-area-inset-bottom) + 1.5rem))' }}>
        <div className="rounded-[20px] border overflow-hidden w-full" style={{ maxWidth: width, maxHeight: 'calc(100vh - 2rem)', background: 'var(--bg-surface)', borderColor: 'var(--border)', boxShadow: 'var(--shadow-xl)' }}>
        {title && (
          <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-semibold text-[16px]" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{title}</h2>
            <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:brightness-110 transition-all" style={{ background: 'var(--bg-card)', color: 'var(--text-muted)' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        )}
          <div className="overflow-y-auto" style={{ maxHeight: title ? 'calc(100vh - 6.5rem)' : 'calc(100vh - 2rem)' }}>{children}</div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DS SELECT
   ═══════════════════════════════════════════════════════════ */

interface SelectProps {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  label?: string;
  disabled?: boolean;
}

export function Select({ options, value, onChange, label, disabled = false }: SelectProps) {
  const selectId = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open || disabled) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [disabled, open]);

  return (
    <div ref={rootRef} className="flex flex-col gap-1 relative">
      {label && <label htmlFor={selectId} className="text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>{label}</label>}
      <button
        id={selectId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="w-full min-h-[44px] rounded-[10px] border px-3 py-2 text-[13px] outline-none cursor-pointer text-left flex items-center justify-between gap-3 transition-all duration-150 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60 touch-manipulation"
        style={{
          background: 'var(--bg-input)',
          borderColor: open ? 'var(--accent)' : 'var(--border)',
          color: 'var(--text-primary)',
          boxShadow: open ? '0 0 0 3px var(--accent-subtle)' : 'none',
        }}
        onClick={() => {
          if (!disabled) {
            setOpen((prev) => !prev);
          }
        }}
      >
        <span className="truncate">{selectedOption?.label ?? 'Selecciona una opción'}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`flex-shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && !disabled && (
        <div
          className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-[12px] border"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-xl)',
          }}
        >
          <div className="max-h-64 overflow-y-auto py-1">
            {options.map((option) => {
              const active = option.value === value;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className="w-full px-3 py-2 text-left text-[13px] transition-colors duration-150"
                  style={{
                    background: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                  }}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
