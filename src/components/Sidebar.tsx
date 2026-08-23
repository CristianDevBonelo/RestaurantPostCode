import { useRef } from 'react';
import type { OperationalActor, Screen } from '../types';
import {
  IconMenu, IconGrid, IconTable, IconReport,
  IconSettings, IconDesign, IconMobile, IconKitchen,
  IconSun, IconMoon,
} from './Icons';

interface NavItem {
  id: Screen;
  icon: React.ReactNode;
  label: string;
  dividerBefore?: boolean;
  allowedActors?: OperationalActor[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'pos',           icon: <IconGrid size={20} />,    label: 'POS / Pedidos', allowedActors: ['administrador', 'cajero'] },
  { id: 'tables',        icon: <IconTable size={20} />,   label: 'Mesas', allowedActors: ['administrador', 'mesero', 'cajero'] },
  { id: 'kitchen',       icon: <IconKitchen size={20} />, label: 'Cocina', allowedActors: ['administrador', 'cocina'] },
  { id: 'reports',       icon: <IconReport size={20} />,  label: 'Reportes', dividerBefore: true, allowedActors: ['administrador', 'cajero', 'contador'] },
  { id: 'settings',      icon: <IconSettings size={20} />,label: 'Configuración', allowedActors: ['administrador'] },
  { id: 'design-system', icon: <IconDesign size={20} />,  label: 'Sistema de Diseño', allowedActors: ['administrador'] },
  { id: 'mobile',        icon: <IconMobile size={20} />,  label: 'Mesero Móvil', dividerBefore: true, allowedActors: ['administrador', 'mesero'] },
];

interface SidebarProps {
  current: Screen;
  onNav: (s: Screen) => void;
  dark: boolean;
  onToggleDark: () => void;
  actor: OperationalActor;
  kitchenAlerts: number;
  billingAlerts: number;
}

export default function Sidebar({ current, onNav, dark, onToggleDark, actor, kitchenAlerts, billingAlerts }: SidebarProps) {
  const visibleItems = NAV_ITEMS.filter((item) => !item.allowedActors || item.allowedActors.includes(actor));
  const homeScreen = visibleItems[0]?.id ?? 'pos';
  const handledTouchToggleRef = useRef(false);

  return (
    <aside
      className="flex flex-col items-center py-4 flex-shrink-0 select-none"
      style={{
        width: 'var(--sidebar-w)',
        background: 'var(--bg-sidebar)',
        borderRight: '1px solid var(--border)',
        height: '100%',
        minHeight: '100%',
      }}
    >
      {/* Hamburger */}
      <button
        onClick={() => onNav(homeScreen)}
        className="w-11 h-11 flex items-center justify-center rounded-xl mb-5 transition-all duration-150 hover:brightness-110 touch-manipulation"
        style={{ color: 'var(--text-muted)' }}
        title="Ir al módulo principal de pedidos"
      >
        <IconMenu size={18} />
      </button>

      {/* Nav items */}
      <nav className="flex flex-col items-center gap-1 flex-1 w-full px-2 pt-3">
        {visibleItems.map((item) => {
          const active = current === item.id;
          const badgeCount = item.id === 'kitchen'
            ? kitchenAlerts
            : item.id === 'pos'
              ? billingAlerts
              : 0;
          return (
            <div key={item.id} className="w-full">
              {item.dividerBefore && (
                <div className="h-px mx-2 my-2" style={{ background: 'var(--border)' }} />
              )}
              <button
                onClick={() => onNav(item.id)}
                title={item.label}
                className="relative w-full h-11 flex items-center justify-center rounded-xl transition-all duration-150 group touch-manipulation"
                style={{
                  background: active ? 'var(--accent-subtle)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {active && (
                  <div
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 rounded-r-full"
                    style={{ height: 24, background: 'var(--accent)' }}
                  />
                )}
                {item.icon}
                {badgeCount > 0 && (
                  <span
                    className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center text-[9px] font-bold"
                    style={{ background: 'var(--error)', color: '#fff' }}
                  >
                    {badgeCount}
                  </span>
                )}
                {/* Tooltip */}
                <span
                  className="absolute left-[calc(100%+8px)] z-50 px-2.5 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150"
                  style={{ background: 'var(--bg-card)', color: 'var(--text-primary)', boxShadow: 'var(--shadow-md)', border: '1px solid var(--border)' }}
                >
                  {item.label}
                </span>
              </button>
            </div>
          );
        })}
      </nav>

      {/* Dark mode toggle */}
      <button
        type="button"
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') {
            event.preventDefault();
            handledTouchToggleRef.current = true;
            onToggleDark();
          }
        }}
        onClick={() => {
          if (handledTouchToggleRef.current) {
            handledTouchToggleRef.current = false;
            return;
          }
          onToggleDark();
        }}
        className="mb-7 flex h-12 w-12 items-center justify-center rounded-xl transition-all duration-150 hover:brightness-110 touch-manipulation"
        style={{ color: 'var(--text-muted)' }}
        title={dark ? 'Modo claro' : 'Modo oscuro'}
      >
        {dark ? <IconSun size={20} /> : <IconMoon size={20} />}
      </button>
    </aside>
  );
}
