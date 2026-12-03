import { useRef } from "react"

import type { OperationalActor, Screen } from "../types"

import {
  IconGrid,
  IconTable,
  IconReport,
  IconSettings,
  IconDesign,
  IconMobile,
  IconSun,
  IconMoon,
  IconKitchen,
} from "./Icons"

type NavSectionId = "operation" | "management"

interface NavItem {
  id: Screen

  icon: React.ReactNode

  label: string

  section: NavSectionId

  allowedActors?: OperationalActor[]
}

interface NavSection {
  id: NavSectionId

  label: string
}

const NAV_SECTIONS: NavSection[] = [
  { id: "operation", label: "Operación" },

  { id: "management", label: "Administración" },
]

const NAV_ITEMS: NavItem[] = [
  {
    id: "pos",
    icon: <IconGrid size={19} />,
    label: "POS / Pedidos",
    section: "operation",
    allowedActors: ["administrador", "cajero"],
  },

  {
    id: "tables",
    icon: <IconTable size={19} />,
    label: "Mesas",
    section: "operation",
    allowedActors: ["administrador", "mesero", "cajero"],
  },

  {
    id: "kitchen",
    icon: <IconKitchen size={19} />,
    label: "Cocina",
    section: "operation",
    allowedActors: ["administrador", "cocina"],
  },

  {
    id: "mobile",
    icon: <IconMobile size={19} />,
    label: "Mesero Móvil",
    section: "operation",
    allowedActors: ["administrador", "mesero"],
  },

  {
    id: "reports",
    icon: <IconReport size={19} />,
    label: "Reportes",
    section: "management",
    allowedActors: ["administrador", "cajero", "contador"],
  },

  {
    id: "settings",
    icon: <IconSettings size={19} />,
    label: "Configuración",
    section: "management",
    allowedActors: ["administrador"],
  },

  {
    id: "design-system",
    icon: <IconDesign size={19} />,
    label: "Sistema de Diseño",
    section: "management",
    allowedActors: ["administrador"],
  },
]

interface SidebarProps {
  current: Screen

  onNav: (s: Screen) => void

  dark: boolean

  onToggleDark: () => void

  actor: OperationalActor

  kitchenAlerts: number

  billingAlerts: number
}

export default function Sidebar({
  current,

  onNav,

  dark,

  onToggleDark,

  actor,

  kitchenAlerts,

  billingAlerts,
}: SidebarProps) {
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.allowedActors || item.allowedActors.includes(actor),
  )

  const homeScreen = visibleItems[0]?.id ?? "pos"

  const handledTouchToggleRef = useRef(false)

  const visibleSections = NAV_SECTIONS.map((section) => ({
    ...section,

    items: visibleItems.filter((item) => item.section === section.id),
  })).filter((section) => section.items.length > 0)

  const toggleThemeOnPointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (event.pointerType === "touch") {
      event.preventDefault()

      handledTouchToggleRef.current = true

      onToggleDark()
    }
  }

  const toggleThemeOnClick = () => {
    if (handledTouchToggleRef.current) {
      handledTouchToggleRef.current = false

      return
    }

    onToggleDark()
  }

  return (
    <aside
      aria-label="Menú lateral"
      className="flex h-full flex-shrink-0 flex-col select-none border-r px-3 py-4 sm:px-4"
      style={{
        width: "var(--sidebar-w-mobile, var(--sidebar-w))",

        background: "var(--bg-sidebar)",

        borderColor: "var(--border)",

        backdropFilter: "blur(18px) saturate(145%)",

        height: "100%",

        minHeight: "100%",
      }}
    >
      <button
        onClick={() => onNav(homeScreen)}
        className="group mb-7 flex min-h-[68px] w-full items-center gap-3 rounded-2xl border px-3 text-left transition-colors duration-150 hover:bg-[var(--bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] touch-manipulation"
        style={{ borderColor: "var(--border)", background: "var(--bg-card)" }}
        title="Ir al módulo principal"
      >
        <span
          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[14px] border transition-transform duration-150 group-hover:scale-[1.03]"
          style={{
            background: "var(--accent-subtle)",

            borderColor:
              "color-mix(in srgb, var(--accent) 32%, transparent)",

            color: "var(--accent)",
          }}
        >
          <IconGrid size={20} strokeWidth={1.8} />
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span
              className="text-[15px] font-bold tracking-[0.04em]"
              style={{ color: "var(--text-primary)" }}
            >
              RESTO
            </span>
            <span
              className="rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em]"
              style={{
                color: "var(--accent)",

                borderColor:
                  "color-mix(in srgb, var(--accent) 26%, transparent)",

                background: "var(--accent-subtle)",

                fontFamily: "var(--font-mono)",
              }}
            >
              POS
            </span>
          </span>
          <span
            className="mt-1 block truncate text-[11px]"
            style={{ color: "var(--text-muted)" }}
          >
            Gestión de restaurante
          </span>
        </span>
      </button>

      <nav
        aria-label="Navegación principal"
        className="app-scroll min-h-0 flex-1 space-y-5 pr-0.5"
      >
        {visibleSections.map((section) => (
          <section key={section.id} aria-label={section.label}>
            <p
              className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em]"
              style={{
                color: "var(--text-muted)",
                fontFamily: "var(--font-mono)",
              }}
            >
              {section.label}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const active = current === item.id

                const badgeCount =
                  item.id === "kitchen"
                    ? kitchenAlerts
                    : item.id === "pos"
                      ? billingAlerts
                      : 0

                return (
                  <button
                    key={item.id}
                    onClick={() => onNav(item.id)}
                    aria-current={active ? "page" : undefined}
                    className="group relative flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 text-left transition-all duration-150 hover:bg-[var(--bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] touch-manipulation"
                    style={{
                      background: active
                        ? "var(--accent-subtle)"
                        : "transparent",

                      color: active
                        ? "var(--text-primary)"
                        : "var(--text-secondary)",

                      borderColor: active
                        ? "color-mix(in srgb, var(--accent) 24%, transparent)"
                        : "transparent",
                    }}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-px top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full"
                        style={{ background: "var(--accent)" }}
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg transition-colors duration-150"
                      style={{
                        background: active
                          ? "var(--bg-surface)"
                          : "transparent",

                        color: active ? "var(--accent)" : "var(--text-muted)",
                      }}
                    >
                      {item.icon}
                    </span>
                    <span
                      className="min-w-0 flex-1 truncate text-[13px]"
                      style={{ fontWeight: active ? 600 : 500 }}
                    >
                      {item.label}
                    </span>
                    {badgeCount > 0 && (
                      <span
                        aria-label={`${badgeCount} alertas`}
                        className="flex h-[19px] min-w-[19px] items-center justify-center rounded-md px-1 text-[10px] font-semibold tabular-nums"
                        style={{ background: "var(--error)", color: "#fff" }}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </nav>

      <div
        className="mt-4 rounded-2xl border p-3"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl"
              style={{
                color: "var(--accent)",
                background: "var(--accent-subtle)",
              }}
            >
              {dark ? <IconMoon size={17} /> : <IconSun size={17} />}
            </span>
            <span className="min-w-0">
              <span
                className="block text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: "var(--text-muted)" }}
              >
                Apariencia
              </span>
              <span
                className="mt-0.5 block text-[12px] font-medium"
                style={{ color: "var(--text-primary)" }}
              >
                {dark ? "Modo oscuro" : "Modo claro"}
              </span>
            </span>
          </div>
          <button
            type="button"
            onPointerDown={toggleThemeOnPointerDown}
            onClick={toggleThemeOnClick}
            aria-label={`Cambiar a modo ${dark ? "claro" : "oscuro"}`}
            aria-pressed={dark}
            title={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            className="relative h-6 w-11 flex-shrink-0 rounded-full border p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] touch-manipulation"
            style={{
              background: dark ? "var(--accent)" : "var(--bg-hover)",

              borderColor: dark ? "var(--accent)" : "var(--border-strong)",
            }}
          >
            <span
              aria-hidden="true"
              className={`block h-4 w-4 rounded-full shadow-sm transition-transform duration-200 ${
                dark ? "translate-x-5" : "translate-x-0"
              }`}
              style={{
                background: dark
                  ? "var(--text-on-accent)"
                  : "var(--text-primary)",
              }}
            />
          </button>
        </div>
      </div>
    </aside>
  )
}
