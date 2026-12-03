import { useState } from 'react';
import { MENU_ITEMS, SAMPLE_ORDERS } from '../data';
import { StatCard, Card, Select } from '../components/ui';
import { IconTrend, IconUsers, IconStar, IconTag, IconReport } from '../components/Icons';
import { formatCurrency } from '../currency';

type Period = 'today' | 'week' | 'month';

const DAILY_DATA = [
  { hour: '09:00', revenue: 142, orders: 8 },
  { hour: '10:00', revenue: 215, orders: 12 },
  { hour: '11:00', revenue: 387, orders: 21 },
  { hour: '12:00', revenue: 892, orders: 48 },
  { hour: '13:00', revenue: 1240, orders: 67 },
  { hour: '14:00', revenue: 975, orders: 52 },
  { hour: '15:00', revenue: 430, orders: 24 },
  { hour: '16:00', revenue: 318, orders: 17 },
  { hour: '17:00', revenue: 512, orders: 28 },
  { hour: '18:00', revenue: 1105, orders: 60 },
  { hour: '19:00', revenue: 1487, orders: 81 },
  { hour: '20:00', revenue: 1320, orders: 72 },
  { hour: '21:00', revenue: 976, orders: 53 },
  { hour: '22:00', revenue: 441, orders: 24 },
];

const WEEKLY_DATA = [
  { hour: 'Lun', revenue: 4200, orders: 230 },
  { hour: 'Mar', revenue: 3800, orders: 210 },
  { hour: 'Mié', revenue: 5100, orders: 280 },
  { hour: 'Jue', revenue: 6200, orders: 340 },
  { hour: 'Vie', revenue: 8900, orders: 490 },
  { hour: 'Sáb', revenue: 11200, orders: 620 },
  { hour: 'Dom', revenue: 9800, orders: 540 },
];

const TOP_ITEMS = [
  { name: 'Pollo Piccata',   cat: 'Pastas',   orders: 142, revenue: 1779, img: MENU_ITEMS[0].image },
  { name: 'Pizza BBQ de Pollo', cat: 'Pizzas',   orders: 128, revenue: 1728, img: MENU_ITEMS[9].image },
  { name: 'Rollo de Salmón',       cat: 'Sushi',   orders: 115, revenue: 1817, img: MENU_ITEMS[12].image },
  { name: 'Camarones a la Parmigiana', cat: 'Pastas',   orders: 97,  revenue: 1397, img: MENU_ITEMS[3].image },
  { name: 'Negroni Sbagliato', cat: 'Bebidas',  orders: 89,  revenue: 846,  img: MENU_ITEMS[24].image },
  { name: 'Tiramisú',          cat: 'Postres',orders: 81,  revenue: 608,  img: MENU_ITEMS[19].image },
];

const CATEGORY_BREAKDOWN = [
  { name: 'Pastas',   pct: 34, color: 'var(--accent)' },
  { name: 'Pizzas',   pct: 22, color: 'var(--info)' },
  { name: 'Sushi',    pct: 18, color: 'var(--success)' },
  { name: 'Bebidas',  pct: 14, color: 'var(--warning)' },
  { name: 'Ensaladas', pct: 8,  color: 'var(--text-secondary)' },
  { name: 'Postres',  pct: 4,  color: 'var(--text-muted)' },
];

function BarChart({ data, valueKey = 'revenue' }: { data: typeof DAILY_DATA; valueKey?: string }) {
  const max = Math.max(...data.map(d => (d as unknown as Record<string, number>)[valueKey]));
  return (
    <div className="flex items-end gap-1.5 h-36">
      {data.map((d, i) => {
        const val = (d as unknown as Record<string, number>)[valueKey];
        const h = Math.max(4, (val / max) * 100);
        const isHigh = h > 70;
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-1 group cursor-pointer">
            <div className="relative w-full flex items-end justify-center" style={{ height: 130 }}>
              {/* Tooltip */}
              <div className="absolute bottom-full mb-1.5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 px-2 py-1 rounded-lg text-[10px] font-medium whitespace-nowrap"
                style={{ background: 'var(--bg-card)', color: 'var(--text-primary)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)' }}>
                {valueKey === 'revenue' ? formatCurrency(val) : val}
              </div>
              <div
                className="w-full rounded-t-[4px] transition-all duration-300 group-hover:brightness-125"
                style={{
                  height: `${h}%`,
                  background: isHigh ? 'var(--accent)' : 'var(--bg-card)',
                  border: '1px solid var(--border)',
                }}
              />
            </div>
            <span className="text-[9px] text-center" style={{ color: 'var(--text-muted)' }}>{d.hour}</span>
          </div>
        );
      })}
    </div>
  );
}

function DonutSegment({ pct, offset, color, total }: { pct: number; offset: number; color: string; total: number }) {
  const r = 52;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  const gap = circ - dash;
  const rotation = (offset / 100) * 360 - 90;
  return (
    <circle
      cx="60" cy="60" r={r}
      fill="none"
      stroke={color}
      strokeWidth="16"
      strokeDasharray={`${dash} ${gap}`}
      strokeDashoffset={0}
      transform={`rotate(${rotation} 60 60)`}
      strokeLinecap="butt"
    />
  );
}

export default function ReportsScreen() {
  const [period, setPeriod] = useState<Period>('today');
  const [chartType, setChartType] = useState<'revenue' | 'orders'>('revenue');

  const chartData = period === 'today' ? DAILY_DATA : WEEKLY_DATA;

  const totalRevenue = chartData.reduce((s, d) => s + d.revenue, 0);
  const totalOrders = chartData.reduce((s, d) => s + d.orders, 0);

  let cumOffset = 0;
  const donutSegments = CATEGORY_BREAKDOWN.map(cat => {
    const seg = { ...cat, offset: cumOffset };
    cumOffset += cat.pct;
    return seg;
  });

  return (
    <div className="app-scroll flex-1" style={{ background: 'var(--bg-base)' }}>
      {/* Header */}
      <div className="sticky top-0 z-10 px-6 py-4 border-b flex items-center justify-between" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
        <div>
          <h1 className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Reportes y analítica</h1>
          <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
            {period === 'today' ? new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
            : period === 'week' ? 'Esta semana'
            : 'Este mes'}
          </p>
        </div>
        <div className="flex gap-2">
          {(['today', 'week', 'month'] as Period[]).map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className="px-3 py-1.5 rounded-[8px] text-[12px] font-medium capitalize border transition-all"
              style={{
                background: period === p ? 'var(--accent-subtle)' : 'transparent',
                color: period === p ? 'var(--accent)' : 'var(--text-muted)',
                borderColor: period === p ? 'var(--accent-ring)' : 'var(--border)',
              }}
            >{p === 'today' ? 'Hoy' : p === 'week' ? 'Semana' : 'Mes'}</button>
          ))}
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* KPI row */}
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
          <StatCard label="Ingresos totales" value={formatCurrency(totalRevenue)} change="12.4% vs ayer" positive icon={<IconTrend size={18} />} accent />
          <StatCard label="Pedidos totales" value={totalOrders.toString()} change="8.2% vs ayer" positive icon={<IconReport size={18} />} />
          <StatCard label="Ticket promedio" value={formatCurrency(totalRevenue / totalOrders)} change="3.7% vs ayer" positive icon={<IconTag size={18} />} />
          <StatCard label="Comensales atendidos" value={(totalOrders * 2.4).toFixed(0)} change="5.1% vs ayer" positive icon={<IconUsers size={18} />} />
        </div>

        {/* Revenue chart */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-[15px]" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
              {chartType === 'revenue' ? 'Ingresos' : 'Pedidos'} por {period === 'today' ? 'hora' : 'día'}
            </h2>
            <div className="flex gap-1.5">
              {(['revenue', 'orders'] as const).map(t => (
                <button key={t} onClick={() => setChartType(t)}
                  className="px-2.5 py-1 rounded-[6px] text-[11px] font-medium capitalize border transition-all"
                  style={{
                    background: chartType === t ? 'var(--accent-subtle)' : 'transparent',
                    color: chartType === t ? 'var(--accent)' : 'var(--text-muted)',
                    borderColor: chartType === t ? 'var(--accent)' : 'var(--border)',
                  }}>{t === 'revenue' ? 'ingresos' : 'pedidos'}</button>
              ))}
            </div>
          </div>
          <BarChart data={chartData} valueKey={chartType} />
        </Card>

        {/* Bottom row */}
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
          {/* Top items */}
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <IconStar size={16} style={{ color: 'var(--accent)' } as React.CSSProperties} />
              <h2 className="font-semibold text-[15px]" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Productos destacados</h2>
            </div>
            <div className="space-y-3">
              {TOP_ITEMS.map((item, i) => (
                <div key={item.name} className="flex items-center gap-3">
                  <span className="text-[12px] font-bold w-4 flex-shrink-0" style={{ color: i < 3 ? 'var(--accent)' : 'var(--text-muted)' }}>
                    {i + 1}
                  </span>
                  <div className="w-8 h-8 rounded-[6px] overflow-hidden flex-shrink-0">
                    <img src={item.img} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-medium truncate" style={{ color: 'var(--text-primary)' }}>{item.name}</p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{item.cat} · {item.orders} pedidos</p>
                  </div>
                  <span className="text-[12px] font-bold" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                    {formatCurrency(item.revenue)}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Category breakdown */}
          <Card>
            <h2 className="font-semibold text-[15px] mb-4" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Por categoría</h2>
            <div className="flex items-center gap-6">
              <div className="flex-shrink-0">
                <svg width="120" height="120" viewBox="0 0 120 120">
                  {donutSegments.map((seg, i) => (
                    <DonutSegment key={i} pct={seg.pct} offset={seg.offset} color={seg.color} total={100} />
                  ))}
                  <text x="60" y="56" textAnchor="middle" style={{ fontSize: 14, fontWeight: 700, fill: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>
                    {totalOrders}
                  </text>
                  <text x="60" y="70" textAnchor="middle" style={{ fontSize: 9, fill: 'var(--text-muted)' }}>pedidos</text>
                </svg>
              </div>
              <div className="flex-1 space-y-2">
                {CATEGORY_BREAKDOWN.map(cat => (
                  <div key={cat.name} className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: cat.color }} />
                    <span className="flex-1 text-[12px]" style={{ color: 'var(--text-secondary)' }}>{cat.name}</span>
                    <span className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>{cat.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Recent orders */}
          <Card>
            <h2 className="font-semibold text-[15px] mb-4" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Pedidos recientes</h2>
            <div className="space-y-3">
              {SAMPLE_ORDERS.map(order => {
                const total = order.items.reduce((s, i) => s + i.item.price * i.quantity, 0);
                const statusColor = order.status === 'served' ? 'var(--success)' : order.status === 'ready' ? 'var(--accent)' : order.status === 'preparing' ? 'var(--warning)' : 'var(--text-muted)';
                const statusLabel = order.status === 'served' ? 'entregado' : order.status === 'ready' ? 'listo' : order.status === 'preparing' ? 'preparando' : 'pendiente';
                return (
                  <div key={order.id} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0"
                      style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                      #{order.number}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-medium" style={{ color: 'var(--text-primary)' }}>Mesa {order.tableNumber} · {order.waiter}</p>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{order.items.length} ítems · {order.guests} comensales</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[12px] font-bold" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{formatCurrency(total)}</p>
                      <p className="text-[10px] capitalize" style={{ color: statusColor }}>{statusLabel}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
