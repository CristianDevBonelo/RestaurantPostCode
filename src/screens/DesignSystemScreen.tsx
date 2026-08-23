import { useState } from 'react';
import { Button, Badge, Input, Card, StatCard, Toggle, Avatar, Divider, Modal, Select } from '../components/ui';
import { IconSearch, IconPlus, IconBell, IconStar, IconTrend, IconReport, IconUsers } from '../components/Icons';
import { formatCurrency } from '../currency';
import { useTheme } from '../theme';

const BUTTON_STYLE_PRESETS = [
  {
    value: 'suave',
    label: 'Suave',
    radius: '10px',
    weight: '500',
    spacing: '0em',
    transform: 'none',
    shadow: 'none',
  },
  {
    value: 'ejecutivo',
    label: 'Ejecutivo',
    radius: '12px',
    weight: '600',
    spacing: '0.01em',
    transform: 'none',
    shadow: 'var(--shadow-sm)',
  },
  {
    value: 'compacto',
    label: 'Compacto',
    radius: '8px',
    weight: '600',
    spacing: '0.02em',
    transform: 'uppercase',
    shadow: 'none',
  },
];

const INPUT_STYLE_PRESETS = [
  {
    value: 'clasico',
    label: 'Clásico',
    radius: '10px',
    borderWidth: '1px',
    paddingY: '0.5rem',
    paddingX: '0.75rem',
  },
  {
    value: 'compacto',
    label: 'Compacto',
    radius: '8px',
    borderWidth: '1px',
    paddingY: '0.4rem',
    paddingX: '0.65rem',
  },
  {
    value: 'amplio',
    label: 'Amplio',
    radius: '12px',
    borderWidth: '1px',
    paddingY: '0.7rem',
    paddingX: '0.9rem',
  },
];

const BADGE_STYLE_PRESETS = [
  {
    value: 'capsula',
    label: 'Cápsula',
    radius: '9999px',
    weight: '500',
    spacing: '0em',
  },
  {
    value: 'editorial',
    label: 'Editorial',
    radius: '10px',
    weight: '600',
    spacing: '0.03em',
  },
  {
    value: 'compacto',
    label: 'Compacto',
    radius: '8px',
    weight: '600',
    spacing: '0.01em',
  },
];

const CARD_STYLE_PRESETS = [
  {
    value: 'plano',
    label: 'Plano',
    radius: '14px',
    borderWidth: '1px',
    shadow: 'none',
  },
  {
    value: 'elevado',
    label: 'Elevado',
    radius: '16px',
    borderWidth: '1px',
    shadow: 'var(--shadow-sm)',
  },
  {
    value: 'panel',
    label: 'Panel',
    radius: '12px',
    borderWidth: '2px',
    shadow: 'none',
  },
];

const RADIUS_OPTIONS = [
  { value: '8px', label: 'Suave 8px' },
  { value: '10px', label: 'Base 10px' },
  { value: '12px', label: 'Medio 12px' },
  { value: '14px', label: 'Amplio 14px' },
  { value: '16px', label: 'Grande 16px' },
  { value: '9999px', label: 'Cápsula' },
];

const BORDER_WIDTH_OPTIONS = [
  { value: '1px', label: 'Fino 1px' },
  { value: '2px', label: 'Marcado 2px' },
  { value: '3px', label: 'Fuerte 3px' },
];

const INPUT_PADDING_Y_OPTIONS = [
  { value: '0.4rem', label: 'Compacto' },
  { value: '0.5rem', label: 'Base' },
  { value: '0.6rem', label: 'Cómodo' },
  { value: '0.7rem', label: 'Amplio' },
];

const INPUT_PADDING_X_OPTIONS = [
  { value: '0.65rem', label: 'Compacto' },
  { value: '0.75rem', label: 'Base' },
  { value: '0.85rem', label: 'Cómodo' },
  { value: '0.9rem', label: 'Amplio' },
];

const LETTER_SPACING_OPTIONS = [
  { value: '0em', label: 'Normal' },
  { value: '0.01em', label: 'Leve' },
  { value: '0.02em', label: 'Media' },
  { value: '0.03em', label: 'Alta' },
];

const FONT_WEIGHT_OPTIONS = [
  { value: '500', label: 'Medio 500' },
  { value: '600', label: 'Semibold 600' },
  { value: '700', label: 'Bold 700' },
];

const CARD_SHADOW_OPTIONS = [
  { value: 'none', label: 'Sin sombra' },
  { value: 'var(--shadow-xs)', label: 'Suave' },
  { value: 'var(--shadow-sm)', label: 'Media' },
  { value: 'var(--shadow-md)', label: 'Profunda' },
];

const COLORS = [
  // Accent
  { name: '--accent',         label: 'Acento',          group: 'Marca' },
  { name: '--accent-hover',   label: 'Acento Hover',    group: 'Marca' },
  { name: '--accent-subtle',  label: 'Acento Suave',    group: 'Marca' },
  // Surfaces
  { name: '--bg-base',        label: 'Fondo base', group: 'Superficies' },
  { name: '--bg-surface',     label: 'Superficie',         group: 'Superficies' },
  { name: '--bg-card',        label: 'Tarjeta',            group: 'Superficies' },
  { name: '--bg-sidebar',     label: 'Barra lateral',         group: 'Superficies' },
  // Text
  { name: '--text-primary',   label: 'Texto primario',    group: 'Texto' },
  { name: '--text-secondary', label: 'Texto secundario',  group: 'Texto' },
  { name: '--text-muted',     label: 'Texto tenue',      group: 'Texto' },
  // Borders
  { name: '--border',         label: 'Borde',          group: 'Bordes' },
  { name: '--border-strong',  label: 'Borde fuerte',   group: 'Bordes' },
  // Status
  { name: '--success',        label: 'Éxito',         group: 'Estados' },
  { name: '--warning',        label: 'Advertencia',         group: 'Estados' },
  { name: '--error',          label: 'Error',           group: 'Estados' },
  { name: '--info',           label: 'Información',            group: 'Estados' },
];

const COLOR_GROUPS = ['Marca', 'Superficies', 'Texto', 'Bordes', 'Estados'];

const TYPE_SCALE = [
  { label: 'Display 4XL', size: 38, weight: 800, font: 'display', sample: 'Bella Italia' },
  { label: 'Display 3XL', size: 30, weight: 700, font: 'display', sample: 'Restaurante' },
  { label: 'Display 2XL', size: 24, weight: 700, font: 'display', sample: 'Especiales del chef' },
  { label: 'Heading XL',  size: 20, weight: 600, font: 'display', sample: 'Menú del día' },
  { label: 'Heading LG',  size: 17, weight: 600, font: 'body',    sample: 'Sección de pastas' },
  { label: 'Body Base',   size: 15, weight: 400, font: 'body',    sample: 'Dos pechugas de pollo salteadas en mantequilla con limón.' },
  { label: 'Body SM',     size: 13, weight: 400, font: 'body',    sample: 'Texto descriptivo para productos del menú y etiquetas del sistema.' },
  { label: 'Caption',     size: 11, weight: 500, font: 'body',    sample: 'CATEGORÍA · METADATOS · HORA' },
  { label: 'Mono',        size: 13, weight: 400, font: 'mono',    sample: `${formatCurrency(14950)}   Pedido #123   15:42` },
];

const SPACING = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map(n => ({ step: n, px: n * 4 }));

const RADII = [
  { name: '--radius-xs', label: 'XS', px: 4 },
  { name: '--radius-sm', label: 'SM', px: 8 },
  { name: '--radius-md', label: 'MD', px: 12 },
  { name: '--radius-lg', label: 'LG', px: 16 },
  { name: '--radius-xl', label: 'XL', px: 24 },
  { name: '--radius-full', label: 'Completo', px: 999 },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3">
        <h2 className="text-[18px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{title}</h2>
        <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
      </div>
      {children}
    </section>
  );
}

function Token({ name }: { name: string }) {
  return (
    <code className="text-[10px] px-1.5 py-0.5 rounded font-mono" style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
      {name}
    </code>
  );
}

const TOKEN_GROUPS = [
  {
    title: 'Marca',
    items: [
      { name: '--accent', label: 'Acento', type: 'color', deriveAccent: true },
      { name: '--accent-hover', label: 'Acento hover', type: 'text' },
      { name: '--accent-subtle', label: 'Acento suave', type: 'text' },
      { name: '--accent-fg', label: 'Texto sobre acento', type: 'color' },
    ],
  },
  {
    title: 'Superficies',
    items: [
      { name: '--bg-base', label: 'Fondo base', type: 'color' },
      { name: '--bg-surface', label: 'Superficie', type: 'color' },
      { name: '--bg-card', label: 'Tarjeta', type: 'color' },
      { name: '--bg-sidebar', label: 'Barra lateral', type: 'color' },
      { name: '--bg-input', label: 'Campo', type: 'color' },
      { name: '--bg-overlay', label: 'Overlay', type: 'text' },
    ],
  },
  {
    title: 'Texto y bordes',
    items: [
      { name: '--text-primary', label: 'Texto primario', type: 'color' },
      { name: '--text-secondary', label: 'Texto secundario', type: 'color' },
      { name: '--text-muted', label: 'Texto tenue', type: 'color' },
      { name: '--border', label: 'Borde', type: 'color' },
      { name: '--border-strong', label: 'Borde fuerte', type: 'color' },
      { name: '--border-focus', label: 'Borde foco', type: 'color' },
    ],
  },
  {
    title: 'Estados',
    items: [
      { name: '--success', label: 'Éxito', type: 'color' },
      { name: '--warning', label: 'Advertencia', type: 'color' },
      { name: '--error', label: 'Error', type: 'color' },
      { name: '--info', label: 'Información', type: 'color' },
      { name: '--status-available', label: 'Mesa disponible', type: 'color' },
      { name: '--status-occupied', label: 'Mesa ocupada', type: 'color' },
      { name: '--status-reserved', label: 'Mesa reservada', type: 'color' },
      { name: '--status-cleaning', label: 'Mesa limpieza', type: 'color' },
    ],
  },
  {
    title: 'Tipografía y escala',
    items: [
      { name: '--text-2xs', label: 'Texto 2XS', type: 'text' },
      { name: '--text-xs', label: 'Texto XS', type: 'text' },
      { name: '--text-sm', label: 'Texto SM', type: 'text' },
      { name: '--text-base', label: 'Texto base', type: 'text' },
      { name: '--text-lg', label: 'Texto LG', type: 'text' },
      { name: '--text-xl', label: 'Texto XL', type: 'text' },
      { name: '--text-2xl', label: 'Texto 2XL', type: 'text' },
      { name: '--text-3xl', label: 'Texto 3XL', type: 'text' },
      { name: '--text-4xl', label: 'Texto 4XL', type: 'text' },
      { name: '--leading-tight', label: 'Leading tight', type: 'text' },
      { name: '--leading-snug', label: 'Leading snug', type: 'text' },
      { name: '--leading-normal', label: 'Leading normal', type: 'text' },
      { name: '--leading-relaxed', label: 'Leading relaxed', type: 'text' },
    ],
  },
  {
    title: 'Bordes y layout',
    items: [
      { name: '--radius-xs', label: 'Radio XS', type: 'text' },
      { name: '--radius-sm', label: 'Radio SM', type: 'text' },
      { name: '--radius-md', label: 'Radio MD', type: 'text' },
      { name: '--radius-lg', label: 'Radio LG', type: 'text' },
      { name: '--radius-xl', label: 'Radio XL', type: 'text' },
      { name: '--radius-full', label: 'Radio completo', type: 'text' },
      { name: '--sidebar-w', label: 'Ancho sidebar', type: 'text' },
      { name: '--topbar-h', label: 'Alto topbar', type: 'text' },
      { name: '--order-panel-w', label: 'Ancho panel pedido', type: 'text' },
      { name: '--grid-gap', label: 'Gap grid', type: 'text' },
      { name: '--grid-gap-sm', label: 'Gap grid SM', type: 'text' },
      { name: '--grid-gap-lg', label: 'Gap grid LG', type: 'text' },
    ],
  },
];

function VariableEditor({
  label,
  value,
  type,
  onChange,
}: {
  label: string;
  value: string;
  type: 'color' | 'text';
  onChange: (value: string) => void;
}) {
  const canUseColorPicker = type === 'color' && /^#[0-9A-F]{6}$/i.test(value);

  return (
    <div className="space-y-2 rounded-[12px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
      <p className="text-[12px] font-medium" style={{ color: 'var(--text-primary)' }}>{label}</p>
      {canUseColorPicker && (
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="h-10 w-full cursor-pointer rounded-[8px] border"
          style={{ borderColor: 'var(--border)', background: 'transparent' }}
        />
      )}
      <Input value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function findPresetValue<T extends { value: string }>(presets: T[], matcher: (preset: T) => boolean) {
  return presets.find(matcher)?.value ?? 'personalizado';
}

export default function DesignSystemScreen() {
  const { mode, vars, setMode, updateVar, resetMode, resetAll, saveTheme, fontOptions, isSaving, backendMessage, usingFallbackData } = useTheme();
  const [modalOpen, setModalOpen] = useState(false);
  const [toggleA, setToggleA] = useState(true);
  const [toggleB, setToggleB] = useState(false);
  const [inputVal, setInputVal] = useState('');
  const [playgroundNombre, setPlaygroundNombre] = useState('Mesa terraza');
  const [playgroundBusqueda, setPlaygroundBusqueda] = useState('pasta');
  const [playgroundCantidad, setPlaygroundCantidad] = useState('4');
  const [playgroundCategoria, setPlaygroundCategoria] = useState('salon');
  const [playgroundEstado, setPlaygroundEstado] = useState<'disponible' | 'preparando' | 'urgente'>('disponible');
  const [playgroundGuardando, setPlaygroundGuardando] = useState(false);
  const [playgroundMensaje, setPlaygroundMensaje] = useState('Listo para probar componentes');
  const [designMessage, setDesignMessage] = useState('Configura tipografías, botones y tokens visuales; luego guarda para aplicar los cambios con confirmación.');

  const badgeVariant =
    playgroundEstado === 'disponible'
      ? 'success'
      : playgroundEstado === 'preparando'
        ? 'warning'
        : 'error';

  const ejecutarAccion = (mensaje: string) => {
    setPlaygroundMensaje(mensaje);
  };

  const guardarPlayground = () => {
    setPlaygroundGuardando(true);
    setPlaygroundMensaje('Guardando configuración del playground...');

    window.setTimeout(() => {
      setPlaygroundGuardando(false);
      setPlaygroundMensaje(`Configuración guardada para ${playgroundNombre}`);
    }, 900);
  };

  const selectedButtonPreset = BUTTON_STYLE_PRESETS.find((preset) => (
    preset.radius === vars['--button-radius']
    && preset.weight === vars['--button-font-weight']
    && preset.spacing === vars['--button-letter-spacing']
    && preset.transform === vars['--button-text-transform']
    && preset.shadow === vars['--button-shadow']
  ))?.value ?? 'personalizado';

  const selectedInputPreset = findPresetValue(INPUT_STYLE_PRESETS, (preset) => (
    preset.radius === vars['--input-radius']
    && preset.borderWidth === vars['--input-border-width']
    && preset.paddingY === vars['--input-padding-y']
    && preset.paddingX === vars['--input-padding-x']
  ));

  const selectedBadgePreset = findPresetValue(BADGE_STYLE_PRESETS, (preset) => (
    preset.radius === vars['--badge-radius']
    && preset.weight === vars['--badge-font-weight']
    && preset.spacing === vars['--badge-letter-spacing']
  ));

  const selectedCardPreset = findPresetValue(CARD_STYLE_PRESETS, (preset) => (
    preset.radius === vars['--card-radius']
    && preset.borderWidth === vars['--card-border-width']
    && preset.shadow === vars['--card-shadow']
  ));

  const applyButtonPreset = (presetValue: string) => {
    const preset = BUTTON_STYLE_PRESETS.find((entry) => entry.value === presetValue);
    if (!preset) {
      return;
    }

    updateVar('--button-radius', preset.radius);
    updateVar('--button-font-weight', preset.weight);
    updateVar('--button-letter-spacing', preset.spacing);
    updateVar('--button-text-transform', preset.transform);
    updateVar('--button-shadow', preset.shadow);
    setDesignMessage(`Preset de botones aplicado: ${preset.label}. Guarda para confirmar los cambios.`);
  };

  const applyInputPreset = (presetValue: string) => {
    const preset = INPUT_STYLE_PRESETS.find((entry) => entry.value === presetValue);
    if (!preset) {
      return;
    }

    updateVar('--input-radius', preset.radius);
    updateVar('--input-border-width', preset.borderWidth);
    updateVar('--input-padding-y', preset.paddingY);
    updateVar('--input-padding-x', preset.paddingX);
    setDesignMessage(`Preset de inputs aplicado: ${preset.label}. Guarda para propagarlo al resto de pantallas.`);
  };

  const applyBadgePreset = (presetValue: string) => {
    const preset = BADGE_STYLE_PRESETS.find((entry) => entry.value === presetValue);
    if (!preset) {
      return;
    }

    updateVar('--badge-radius', preset.radius);
    updateVar('--badge-font-weight', preset.weight);
    updateVar('--badge-letter-spacing', preset.spacing);
    setDesignMessage(`Preset de etiquetas aplicado: ${preset.label}. Guarda para propagarlo al resto de pantallas.`);
  };

  const applyCardPreset = (presetValue: string) => {
    const preset = CARD_STYLE_PRESETS.find((entry) => entry.value === presetValue);
    if (!preset) {
      return;
    }

    updateVar('--card-radius', preset.radius);
    updateVar('--card-border-width', preset.borderWidth);
    updateVar('--card-shadow', preset.shadow);
    setDesignMessage(`Preset de tarjetas aplicado: ${preset.label}. Guarda para propagarlo al resto de pantallas.`);
  };

  const handleSaveDesignSystem = async () => {
    const result = await saveTheme();
    setDesignMessage(result.message);
  };

  const reiniciarPlayground = () => {
    setPlaygroundNombre('Mesa terraza');
    setPlaygroundBusqueda('pasta');
    setPlaygroundCantidad('4');
    setPlaygroundCategoria('salon');
    setPlaygroundEstado('disponible');
    setToggleA(true);
    setToggleB(false);
    setPlaygroundMensaje('Playground reiniciado');
  };

  return (
    <div className="app-scroll flex-1" style={{ background: 'var(--bg-base)' }}>
      <div className="mx-auto max-w-5xl space-y-10 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        {/* Hero */}
        <div className="py-4 text-center sm:py-6 lg:py-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-widest mb-4 border"
            style={{ background: 'var(--accent-subtle)', color: 'var(--accent)', borderColor: 'var(--accent)' }}>
            Sistema de Diseño v1.0
          </div>
          <h1 className="mb-3 text-[28px] font-black leading-tight sm:text-[34px] lg:text-[42px]" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
            Sistema de Diseño POS
          </h1>
          <p className="mx-auto max-w-xl text-[14px] sm:text-[15px] lg:text-[16px]" style={{ color: 'var(--text-secondary)' }}>
            Tokens, tipografía, componentes y retícula: una base unificada para la experiencia POS del restaurante en modos claro y oscuro.
          </p>
        </div>

        {/* COLOR TOKENS */}
        <Section title="Tokens de color">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Configuración persistida</p>
                <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                  Los cambios se aplican en toda la app. Usa guardar para confirmar el estado actual del sistema de diseño en este dispositivo.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant={mode === 'light' ? 'primary' : 'secondary'} size="sm" onClick={() => setMode('light')}>Modo claro</Button>
                <Button variant={mode === 'dark' ? 'primary' : 'secondary'} size="sm" onClick={() => setMode('dark')}>Modo oscuro</Button>
                <Button variant="outline" size="sm" onClick={() => resetMode()}>Restaurar modo actual</Button>
                <Button variant="danger" size="sm" onClick={() => resetAll()}>Restaurar todo</Button>
                <Button variant="primary" size="sm" onClick={() => { void handleSaveDesignSystem(); }} loading={isSaving}>Guardar diseño</Button>
              </div>
            </div>
            <div className="mt-4 rounded-[12px] border px-4 py-3" style={{ borderColor: backendMessage ? 'var(--warning)' : 'var(--success)', background: backendMessage ? 'var(--warning-bg)' : 'var(--success-bg)' }}>
              <p className="text-[12px] font-semibold" style={{ color: backendMessage ? 'var(--warning)' : 'var(--success)' }}>
                {usingFallbackData ? 'Sistema de diseño en respaldo local' : 'Estado del sistema de diseño'}
              </p>
              <p className="mt-1 text-[12px]" style={{ color: backendMessage ? 'var(--warning)' : 'var(--success)' }}>{backendMessage ?? designMessage}</p>
            </div>
          </Card>
          {COLOR_GROUPS.map(group => (
            <div key={group} className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>{group}</p>
              <div className="flex flex-wrap gap-3">
                {COLORS.filter(c => c.group === group).map(color => (
                  <div key={color.name} className="flex flex-col gap-2" style={{ width: 100 }}>
                    <div className="h-14 rounded-[10px] border shadow-sm" style={{ background: `var(${color.name})`, borderColor: 'var(--border)', boxShadow: 'var(--shadow-xs)' }} />
                    <div>
                      <p className="text-[11px] font-medium" style={{ color: 'var(--text-primary)' }}>{color.label}</p>
                      <Token name={color.name} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </Section>

        <Section title="Editor de tokens">
          <div className="space-y-5">
            <Card>
              <div className="space-y-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Tipografías del sistema</p>
                  <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Cambia la tipografía display, de cuerpo y monoespaciada; la vista se actualiza de inmediato y puedes guardar cuando estés conforme.</p>
                </div>
                <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                  <Select label="Tipografía display" value={vars['--font-display']} onChange={(value) => updateVar('--font-display', value)} options={fontOptions.display} />
                  <Select label="Tipografía cuerpo" value={vars['--font-body']} onChange={(value) => updateVar('--font-body', value)} options={fontOptions.body} />
                  <Select label="Tipografía mono" value={vars['--font-mono']} onChange={(value) => updateVar('--font-mono', value)} options={fontOptions.mono} />
                </div>
              </div>
            </Card>
            {TOKEN_GROUPS.map((group) => (
              <Card key={group.title}>
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>{group.title}</p>
                    <p className="text-[13px] mt-1" style={{ color: 'var(--text-secondary)' }}>Modo actual: <strong style={{ color: 'var(--text-primary)' }}>{mode === 'dark' ? 'oscuro' : 'claro'}</strong></p>
                  </div>
                  <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                    {group.items.map((item) => (
                      <VariableEditor
                        key={item.name}
                        label={item.label}
                        value={vars[item.name]}
                        type={item.type}
                        onChange={(value) => updateVar(item.name, value, { deriveAccent: item.deriveAccent })}
                      />
                    ))}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </Section>

        {/* TYPOGRAPHY */}
        <Section title="Escala tipográfica">
          <Card padding="none">
            {TYPE_SCALE.map((t, i) => (
              <div key={t.label}>
                {i > 0 && <div className="h-px mx-5" style={{ background: 'var(--border)' }} />}
                <div className="flex items-baseline gap-6 px-5 py-4 flex-wrap">
                  <div style={{ width: 110, flexShrink: 0 }}>
                    <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>{t.label}</p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{t.size}px / w{t.weight}</p>
                  </div>
                  <p
                    className="flex-1"
                    style={{
                      fontSize: `${t.size}px`,
                      fontWeight: t.weight,
                      fontFamily: t.font === 'mono' ? 'var(--font-mono)' : t.font === 'display' ? 'var(--font-display)' : 'var(--font-body)',
                      color: 'var(--text-primary)',
                      lineHeight: 1.3,
                    }}
                  >
                    {t.sample}
                  </p>
                </div>
              </div>
            ))}
          </Card>
          <div className="flex gap-6 text-[13px]">
            <div><span style={{ color: 'var(--text-muted)' }}>Display: </span><span style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{vars['--font-display']}</span></div>
            <div><span style={{ color: 'var(--text-muted)' }}>Cuerpo: </span><span style={{ fontFamily: 'var(--font-body)', color: 'var(--text-primary)' }}>{vars['--font-body']}</span></div>
            <div><span style={{ color: 'var(--text-muted)' }}>Mono: </span><span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{vars['--font-mono']}</span></div>
          </div>
        </Section>

        {/* BUTTONS */}
        <Section title="Botones">
          <div className="space-y-4">
          <Card>
            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              <Select
                label="Preset de botones"
                value={selectedButtonPreset}
                onChange={applyButtonPreset}
                options={[...BUTTON_STYLE_PRESETS.map((preset) => ({ value: preset.value, label: preset.label })), { value: 'personalizado', label: 'Personalizado actual' }]}
              />
              <Select
                label="Transformación del texto"
                value={vars['--button-text-transform']}
                onChange={(value) => updateVar('--button-text-transform', value)}
                options={[
                  { value: 'none', label: 'Normal' },
                  { value: 'uppercase', label: 'Mayúsculas' },
                  { value: 'capitalize', label: 'Capitalizado' },
                ]}
              />
              <Select
                label="Peso tipográfico"
                value={vars['--button-font-weight']}
                onChange={(value) => updateVar('--button-font-weight', value)}
                options={[
                  { value: '500', label: 'Medio 500' },
                  { value: '600', label: 'Semibold 600' },
                  { value: '700', label: 'Bold 700' },
                ]}
              />
            </div>
          </Card>

          <Card>
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              <VariableEditor label="Radio del botón" value={vars['--button-radius']} type="text" onChange={(value) => updateVar('--button-radius', value)} />
              <VariableEditor label="Espaciado entre letras" value={vars['--button-letter-spacing']} type="text" onChange={(value) => updateVar('--button-letter-spacing', value)} />
              <VariableEditor label="Sombra del botón" value={vars['--button-shadow']} type="text" onChange={(value) => updateVar('--button-shadow', value)} />
            </div>
          </Card>

          <Card>
            <div className="space-y-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: 'var(--text-muted)' }}>Variantes</p>
                <div className="flex flex-wrap gap-3">
                  <Button variant="primary">Primario</Button>
                  <Button variant="secondary">Secundario</Button>
                  <Button variant="outline">Contorno</Button>
                  <Button variant="ghost">Transparente</Button>
                  <Button variant="danger">Peligro</Button>
                </div>
              </div>
              <Divider />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: 'var(--text-muted)' }}>Tamaños</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="xs">Botón XS</Button>
                  <Button size="sm">Botón SM</Button>
                  <Button size="md">Botón MD</Button>
                  <Button size="lg">Botón LG</Button>
                </div>
              </div>
              <Divider />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: 'var(--text-muted)' }}>Estados</p>
                <div className="flex flex-wrap gap-3">
                  <Button loading>Cargando</Button>
                  <Button disabled>Deshabilitado</Button>
                  <Button variant="primary"><IconPlus size={14} /> Con ícono</Button>
                  <Button variant="outline" onClick={() => setModalOpen(true)}>Abrir modal</Button>
                </div>
              </div>
            </div>
          </Card>
          </div>
        </Section>

        {/* BADGES */}
        <Section title="Etiquetas">
          <Card>
            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              <Select
                label="Preset de badges"
                value={selectedBadgePreset}
                onChange={applyBadgePreset}
                options={[...BADGE_STYLE_PRESETS.map((preset) => ({ value: preset.value, label: preset.label })), { value: 'personalizado', label: 'Personalizado actual' }]}
              />
              <Select label="Radio de badge" value={vars['--badge-radius']} onChange={(value) => updateVar('--badge-radius', value)} options={RADIUS_OPTIONS} />
              <Select label="Peso tipográfico badge" value={vars['--badge-font-weight']} onChange={(value) => updateVar('--badge-font-weight', value)} options={FONT_WEIGHT_OPTIONS} />
              <Select label="Espaciado entre letras badge" value={vars['--badge-letter-spacing']} onChange={(value) => updateVar('--badge-letter-spacing', value)} options={LETTER_SPACING_OPTIONS} />
            </div>
          </Card>
          <Card>
            <div className="flex flex-wrap gap-3">
              <Badge variant="success" dot>Disponible</Badge>
              <Badge variant="warning" dot>Preparando</Badge>
              <Badge variant="error" dot>Urgente</Badge>
              <Badge variant="info" dot>Reservado</Badge>
              <Badge variant="accent" dot>Popular</Badge>
              <Badge variant="muted">Por defecto</Badge>
              <Badge variant="success" size="sm">SM</Badge>
              <Badge variant="accent" size="sm">✦ Nuevo</Badge>
            </div>
          </Card>
        </Section>

        {/* INPUTS */}
        <Section title="Campos">
          <Card>
            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              <Select
                label="Preset de inputs"
                value={selectedInputPreset}
                onChange={applyInputPreset}
                options={[...INPUT_STYLE_PRESETS.map((preset) => ({ value: preset.value, label: preset.label })), { value: 'personalizado', label: 'Personalizado actual' }]}
              />
              <Select label="Radio de input" value={vars['--input-radius']} onChange={(value) => updateVar('--input-radius', value)} options={RADIUS_OPTIONS.filter((entry) => entry.value !== '9999px')} />
              <Select label="Borde input" value={vars['--input-border-width']} onChange={(value) => updateVar('--input-border-width', value)} options={BORDER_WIDTH_OPTIONS} />
              <Select label="Padding vertical" value={vars['--input-padding-y']} onChange={(value) => updateVar('--input-padding-y', value)} options={INPUT_PADDING_Y_OPTIONS} />
              <Select label="Padding horizontal" value={vars['--input-padding-x']} onChange={(value) => updateVar('--input-padding-x', value)} options={INPUT_PADDING_X_OPTIONS} />
            </div>
          </Card>
          <Card>
            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
              <Input label="Por defecto" placeholder="Buscar en el menú..." value={inputVal} onChange={e => setInputVal(e.target.value)} />
              <Input label="Con ícono" icon={<IconSearch size={14} />} placeholder="Buscar producto" />
              <Input label="Con error" placeholder="Correo" error="Dirección de correo inválida" />
              <Input label="Con ayuda" placeholder="Código de descuento" helper="Ingresa el código promocional al cobrar" />
              <Input label="Contraseña" type="password" placeholder="••••••••" />
              <Input label="Número" type="number" placeholder="4" />
            </div>
          </Card>
        </Section>

        <Section title="Playground funcional">
          <div className="grid gap-4 xl:grid-cols-[minmax(320px,1.2fr)_minmax(280px,0.8fr)]">
            <Card>
              <div className="space-y-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest mb-1" style={{ color: 'var(--text-muted)' }}>Formulario vivo</p>
                  <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                    Este bloque prueba inputs, selectores, switches, estados, botones y retroalimentación en tiempo real.
                  </p>
                </div>
                <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                  <Input
                    label="Nombre del módulo"
                    value={playgroundNombre}
                    onChange={event => setPlaygroundNombre(event.target.value)}
                    placeholder="Ingresa un nombre"
                  />
                  <Input
                    label="Búsqueda simulada"
                    icon={<IconSearch size={14} />}
                    value={playgroundBusqueda}
                    onChange={event => setPlaygroundBusqueda(event.target.value)}
                    placeholder="Buscar componente"
                  />
                  <Input
                    label="Cantidad de prueba"
                    type="number"
                    value={playgroundCantidad}
                    onChange={event => setPlaygroundCantidad(event.target.value)}
                    placeholder="0"
                  />
                  <Select
                    label="Contexto"
                    value={playgroundCategoria}
                    onChange={setPlaygroundCategoria}
                    options={[
                      { value: 'salon', label: 'Salón principal' },
                      { value: 'domicilios', label: 'Domicilios' },
                      { value: 'cocina', label: 'Cocina' },
                    ]}
                  />
                </div>

                <Divider label="Estados" />

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={playgroundEstado === 'disponible' ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setPlaygroundEstado('disponible')}
                  >
                    Disponible
                  </Button>
                  <Button
                    variant={playgroundEstado === 'preparando' ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setPlaygroundEstado('preparando')}
                  >
                    Preparando
                  </Button>
                  <Button
                    variant={playgroundEstado === 'urgente' ? 'danger' : 'secondary'}
                    size="sm"
                    onClick={() => setPlaygroundEstado('urgente')}
                  >
                    Urgente
                  </Button>
                </div>

                <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                  <Toggle checked={toggleA} onChange={setToggleA} label="Notificaciones activas" />
                    <Toggle checked={toggleB} onChange={setToggleB} label="Ticket térmico automático" size="sm" />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={guardarPlayground} loading={playgroundGuardando}>Guardar</Button>
                  <Button variant="outline" onClick={() => setModalOpen(true)}>Previsualizar modal</Button>
                  <Button variant="ghost" onClick={reiniciarPlayground}>Reiniciar</Button>
                  <Button variant="secondary" onClick={() => ejecutarAccion('Se disparó una acción secundaria del sistema de diseño')}>Acción secundaria</Button>
                </div>
              </div>
            </Card>

            <div className="space-y-4">
              <StatCard
                label="Estado actual"
                value={playgroundCantidad || '0'}
                change={playgroundEstado === 'urgente' ? 'Atención inmediata' : 'Sincronizado'}
                positive={playgroundEstado !== 'urgente'}
                icon={<IconBell size={18} />}
              />
              <Card>
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Resumen dinámico</p>
                      <p className="text-[16px] font-bold mt-1" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>{playgroundNombre}</p>
                    </div>
                    <Avatar name={playgroundNombre} size={42} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant={badgeVariant} dot>{playgroundEstado}</Badge>
                    <Badge variant="accent">{playgroundCategoria}</Badge>
                    <Badge variant="muted">Búsqueda: {playgroundBusqueda || 'vacía'}</Badge>
                  </div>
                  <div className="space-y-2 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                    <p>Cantidad configurada: <strong style={{ color: 'var(--text-primary)' }}>{playgroundCantidad || '0'}</strong></p>
                    <p>Notificaciones: <strong style={{ color: 'var(--text-primary)' }}>{toggleA ? 'activas' : 'apagadas'}</strong></p>
                    <p>Ticket térmico automático: <strong style={{ color: 'var(--text-primary)' }}>{toggleB ? 'activo' : 'apagado'}</strong></p>
                  </div>
                  <div className="rounded-[12px] border p-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
                    <p className="text-[11px] font-semibold uppercase tracking-widest mb-1" style={{ color: 'var(--text-muted)' }}>Salida de eventos</p>
                    <p className="text-[13px]" style={{ color: 'var(--text-primary)' }}>{playgroundMensaje}</p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </Section>

        {/* CARDS */}
        <Section title="Tarjetas">
          <Card>
            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              <Select
                label="Preset de cards"
                value={selectedCardPreset}
                onChange={applyCardPreset}
                options={[...CARD_STYLE_PRESETS.map((preset) => ({ value: preset.value, label: preset.label })), { value: 'personalizado', label: 'Personalizado actual' }]}
              />
              <Select label="Radio de card" value={vars['--card-radius']} onChange={(value) => updateVar('--card-radius', value)} options={RADIUS_OPTIONS.filter((entry) => entry.value !== '9999px')} />
              <Select label="Borde de card" value={vars['--card-border-width']} onChange={(value) => updateVar('--card-border-width', value)} options={BORDER_WIDTH_OPTIONS} />
              <Select label="Sombra de card" value={vars['--card-shadow']} onChange={(value) => updateVar('--card-shadow', value)} options={CARD_SHADOW_OPTIONS} />
            </div>
          </Card>
          <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
            <StatCard label="Ingresos" value={formatCurrency(4280000)} change="12.4%" positive icon={<IconTrend size={18} />} accent />
            <StatCard label="Pedidos" value="248" change="8.2%" positive icon={<IconReport size={18} />} />
            <StatCard label="Ticket prom." value={formatCurrency(17250)} change="3.7%" positive icon={<IconUsers size={18} />} />
            <Card>
              <p className="font-semibold text-[14px] mb-2" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Tarjeta base</p>
              <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Úsala para agrupar información relacionada dentro de una superficie contenida.</p>
            </Card>
          </div>
        </Section>

        {/* TOGGLES & AVATARS */}
        <Section title="Controles">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <p className="text-[11px] font-semibold uppercase tracking-widest mb-4" style={{ color: 'var(--text-muted)' }}>Interruptores</p>
              <div className="space-y-4">
                <Toggle checked={toggleA} onChange={setToggleA} label="Notificaciones activas" />
                <Toggle checked={toggleB} onChange={setToggleB} label="Impresión automática en ticket térmico" size="sm" />
              </div>
            </Card>
            <Card>
              <p className="text-[11px] font-semibold uppercase tracking-widest mb-4" style={{ color: 'var(--text-muted)' }}>Avatares</p>
              <div className="flex items-center gap-3">
                <Avatar name="Albert F" size={40} />
                <Avatar name="Sofia R" size={36} />
                <Avatar name="Marco T" size={32} />
                <Avatar name="LB" size={28} />
                <Avatar name="X" size={24} />
              </div>
            </Card>
          </div>
        </Section>

        {/* SPACING */}
        <Section title="Escala de espaciado">
          <Card>
            <div className="flex flex-wrap items-end gap-4">
              {SPACING.map(s => (
                <div key={s.step} className="flex flex-col items-center gap-2">
                  <div className="rounded" style={{ width: s.px, height: s.px, background: 'var(--accent)', opacity: 0.8, minWidth: 4 }} />
                  <p className="text-[10px] font-mono text-center" style={{ color: 'var(--text-muted)' }}>
                    {s.px}px<br />{s.step}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </Section>

        {/* BORDER RADIUS */}
        <Section title="Radio de borde">
          <Card>
            <div className="flex flex-wrap gap-6">
              {RADII.map(r => (
                <div key={r.name} className="flex flex-col items-center gap-2">
                  <div
                    className="w-14 h-14 border-2"
                    style={{ borderColor: 'var(--accent)', borderRadius: r.px > 100 ? '9999px' : `${r.px}px` }}
                  />
                  <div className="text-center">
                    <p className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>{r.label}</p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{r.px > 100 ? '∞' : `${r.px}px`}</p>
                    <Token name={r.name} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </Section>

        {/* 12-COLUMN GRID */}
        <Section title="Sistema de retícula de 12 columnas">
          <Card>
            <p className="text-[13px] mb-4" style={{ color: 'var(--text-secondary)' }}>
              Clase: <code style={{ fontFamily: 'var(--font-mono)' }}>.g12</code> + <code style={{ fontFamily: 'var(--font-mono)' }}>.c{'{n}'}</code> — separación: 16px por defecto, <code>.g12-sm</code> (8px), <code>.g12-lg</code> (24px)
            </p>
            <div className="space-y-2">
              {[12, 6, 4, 3, 2, 1].map(span => (
                <div key={span} className="g12" style={{ gap: 4 }}>
                  {Array.from({ length: 12 / span }).map((_, i) => (
                    <div key={i} style={{ gridColumn: `span ${span}` }}>
                      <div className="h-8 rounded flex items-center justify-center text-[10px] font-bold"
                        style={{ background: 'var(--accent-subtle)', color: 'var(--accent)', border: '1px solid var(--accent)' }}>
                        .c{span}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Card>
        </Section>

        {/* MODAL */}
        <Section title="Modal">
          <Card>
            <p className="text-[13px] mb-4" style={{ color: 'var(--text-secondary)' }}>Haz clic en el botón para ver el componente modal superpuesto.</p>
            <Button variant="outline" onClick={() => setModalOpen(true)}>Abrir ejemplo de modal</Button>
          </Card>
        </Section>

        {/* Spacer */}
        <div className="h-8" />
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Modal de ejemplo">
        <div className="p-5">
          <p className="text-[14px] mb-4" style={{ color: 'var(--text-secondary)' }}>
            Este es un componente modal superpuesto. Haz clic afuera o en el botón × para cerrarlo.
          </p>
          <div className="space-y-3 mb-4">
            <Input label="Nombre" placeholder="Ingresa un nombre..." value={playgroundNombre} onChange={event => setPlaygroundNombre(event.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" fullWidth onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" fullWidth onClick={() => {
              setPlaygroundMensaje(`Modal confirmado para ${playgroundNombre}`);
              setModalOpen(false);
            }}>Confirmar</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
