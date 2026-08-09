import { useEffect, useState } from 'react';
import type { Table, TableLocationType, TableStatus } from '../types';
import { Badge, Button, Card, Input, Modal, Select } from '../components/ui';
import { IconUsers, IconClock, IconCheck, IconX, IconTable } from '../components/Icons';
import { formatCurrency } from '../currency';
import { useAuth } from '../auth';
import { useOperations } from '../operations';

const STATUS_CONFIG: Record<TableStatus, { label: string; bg: string; fg: string; dot: string }> = {
  available: { label: 'Disponible', bg: 'var(--success-bg)', fg: 'var(--success)', dot: 'var(--success)' },
  occupied:  { label: 'Ocupada',    bg: 'var(--warning-bg)', fg: 'var(--warning)', dot: 'var(--warning)' },
  reserved:  { label: 'Reservada',  bg: 'var(--info-bg)',    fg: 'var(--info)',    dot: 'var(--info)' },
  cleaning:  { label: 'Limpieza',   bg: 'var(--bg-card)',    fg: 'var(--text-muted)', dot: 'var(--text-muted)' },
};

const LOCATION_LABELS: Record<TableLocationType, string> = {
  mesa: 'Mesa',
  barra: 'Barra',
  terraza: 'Terraza',
  salon: 'Salón',
};

function TableCard({ table, onClick, selected }: { table: Table; onClick: () => void; selected: boolean }) {
  const cfg = STATUS_CONFIG[table.status];
  const elapsed = table.currentOrderOpenedAt ? Math.round((Date.now() - new Date(table.currentOrderOpenedAt).getTime()) / 60000) : 0;
  const displayName = table.name?.trim() || `Mesa ${table.number.toString().padStart(2, '0')}`;

  return (
    <button
      onClick={onClick}
      className="flex min-h-[220px] flex-col gap-4 rounded-[18px] border p-4 text-left transition-all duration-150 hover:brightness-105 active:scale-[0.98]"
      style={{
        background: selected ? 'linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.02) 100%)' : 'var(--bg-card)',
        borderColor: selected ? 'var(--accent)' : 'var(--border)',
        boxShadow: selected ? '0 0 0 1px var(--accent-subtle)' : 'none',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-[12px]" style={{ background: 'var(--bg-surface)', color: 'var(--accent)' }}>
              <IconTable size={16} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[22px] font-bold leading-none" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
                {displayName}
              </p>
              <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>
                {LOCATION_LABELS[table.locationType]} · #{table.number.toString().padStart(2, '0')}
              </p>
            </div>
          </div>
        </div>
        <Badge variant={table.status === 'available' ? 'success' : table.status === 'occupied' ? 'warning' : table.status === 'reserved' ? 'info' : 'muted'}>
          {cfg.label}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px]" style={{ background: 'var(--bg-surface)', color: 'var(--text-secondary)' }}>
          <IconUsers size={11} />
          {table.seats} puestos
        </div>
        {typeof table.activeAccountCount === 'number' && table.activeAccountCount > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px]" style={{ background: 'var(--bg-surface)', color: 'var(--text-secondary)' }}>
            {table.activeAccountCount} cuenta{table.activeAccountCount === 1 ? '' : 's'} activa{table.activeAccountCount === 1 ? '' : 's'}
          </div>
        )}
      </div>

      <div className="flex-1 rounded-[14px] border px-3.5 py-3.5" style={{ borderColor: 'var(--border)', background: 'rgba(255,255,255,0.02)' }}>
        {table.status === 'occupied' && table.orderId && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>Pedido activo</p>
                <p className="mt-1 text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  #{table.currentOrderNumber ?? '--'}
                </p>
              </div>
              <span className="text-[15px] font-semibold" style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
                {formatCurrency(table.currentOrderTotal ?? 0)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
              <span>Mesero:</span>
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{table.waiter || 'Sin asignar'}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <IconClock size={11} style={{ color: 'var(--text-muted)' } as React.CSSProperties} />
              <span>{elapsed > 0 ? `En servicio hace ${elapsed} min` : 'Servicio iniciado recientemente'}</span>
            </div>
          </div>
        )}
        {table.status === 'reserved' && (
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>Reserva programada</p>
            <p className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>{table.reservedFor || 'Cliente pendiente'}</p>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{table.reservedAt || 'Hora por confirmar'}</p>
          </div>
        )}
        {table.status === 'cleaning' && (
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>Preparación de sala</p>
            <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>La mesa está fuera de servicio mientras se acondiciona para el siguiente turno.</p>
          </div>
        )}
        {table.status === 'available' && (
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>Lista para asignar</p>
            <p className="text-[13px]" style={{ color: 'var(--success)' }}>Disponible para recibir clientes y abrir servicio inmediato.</p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 text-[11px]">
        <span style={{ color: selected ? 'var(--accent)' : 'var(--text-muted)' }}>
          {selected ? 'Mesa seleccionada' : 'Toca para gestionar'}
        </span>
        <span style={{ color: 'var(--text-secondary)' }}>{cfg.label}</span>
      </div>
    </button>
  );
}

export default function TablesScreen() {
  const { can } = useAuth();
  const { tables, selectedTable, activeOrder, selectTable, createTableRecord, deleteTableRecord, reorderTableLayout, updateTableDetails, closeTableOrder, openTableService, changeTableStatus, isSyncing, backendMessage } = useOperations();
  const [selected, setSelected] = useState<Table | null>(null);
  const [filter, setFilter] = useState<TableStatus | 'all'>('all');
  const [tableName, setTableName] = useState('');
  const [tableSeats, setTableSeats] = useState('');
  const [waiterName, setWaiterName] = useState('');
  const [reservedFor, setReservedFor] = useState('');
  const [reservedAt, setReservedAt] = useState('');
  const [locationType, setLocationType] = useState<TableLocationType>('mesa');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const stats = {
    available: tables.filter(t => t.status === 'available').length,
    occupied:  tables.filter(t => t.status === 'occupied').length,
    reserved:  tables.filter(t => t.status === 'reserved').length,
    cleaning:  tables.filter(t => t.status === 'cleaning').length,
  };

  const filtered = filter === 'all' ? tables : tables.filter(t => t.status === filter);

  const selectedOrder = selected?.id === selectedTable?.id ? activeOrder : null;
  const selectedStatus = selected ? STATUS_CONFIG[selected.status] : null;

  useEffect(() => {
    if (!selected) {
      setTableName('');
      setTableSeats('');
      setWaiterName('');
      setReservedFor('');
      setReservedAt('');
      setLocationType('mesa');
      setConfirmDelete(false);
      return;
    }

    setTableName(selected.name?.trim() || `Mesa ${selected.number.toString().padStart(2, '0')}`);
    setTableSeats(String(selected.seats));
    setWaiterName(selected.waiter ?? '');
    setReservedFor(selected.reservedFor ?? '');
    setReservedAt(selected.reservedAt ?? '');
    setLocationType(selected.locationType);
    setConfirmDelete(false);
  }, [selected]);

  useEffect(() => {
    if (!selected) {
      return;
    }

    const refreshed = tables.find((table) => table.id === selected.id);
    if (refreshed && refreshed !== selected) {
      setSelected(refreshed);
    }
  }, [selected, tables]);

  const openSelected = async () => {
    if (!can('table.open')) {
      return;
    }

    if (!selected) {
      return;
    }
    const result = await openTableService(selected.id);
    if (result.ok) {
      selectTable(selected.id);
    }
    setSelected((current) => current ? tables.find((table) => table.id === current.id) ?? current : current);
  };

  const updateStatus = async (id: string, status: TableStatus) => {
    if (!can('table.status')) {
      return;
    }

    const result = await changeTableStatus(id, status);
    if (result.ok) {
      setSelected(null);
    }
  };

  const saveTableDetails = async () => {
    if (!can('table.update')) {
      return;
    }

    if (!selected) {
      return;
    }

    const seats = Number.parseInt(tableSeats, 10);
    const result = await updateTableDetails(selected.id, {
      name: tableName.trim(),
      seats,
      locationType,
      waiter: waiterName.trim(),
      reservedFor: reservedFor.trim(),
      reservedAt: reservedAt.trim(),
    });

    if (result.ok) {
      selectTable(selected.id);
    }
  };

  const closeSelectedOrder = async () => {
    if (!can('order.close')) {
      return;
    }

    if (!selected) {
      return;
    }

    const result = await closeTableOrder(selected.id);
    if (result.ok) {
      selectTable(selected.id);
    }
  };

  const moveSelectedTable = async (direction: -1 | 1) => {
    if (!can('table.reorder')) {
      return;
    }

    if (!selected) {
      return;
    }

    const currentIndex = tables.findIndex((table) => table.id === selected.id);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= tables.length) {
      return;
    }

    const orderedIds = tables.map((table) => table.id);
    const [movedId] = orderedIds.splice(currentIndex, 1);
    orderedIds.splice(nextIndex, 0, movedId);
    const result = await reorderTableLayout(orderedIds);
    if (result.ok) {
      selectTable(selected.id);
    }
  };

  const createNewTable = async () => {
    if (!can('table.create')) {
      return;
    }

    const result = await createTableRecord({ seats: 4, locationType: 'mesa' });
    if (result.ok && result.tableId) {
      selectTable(result.tableId);
    }
  };

  const deleteSelectedTable = async () => {
    if (!can('table.delete')) {
      return;
    }

    if (!selected) {
      return;
    }

    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    const result = await deleteTableRecord(selected.id);
    if (result.ok) {
      setSelected(null);
    }
  };

  return (
    <div className="flex-1 overflow-hidden flex flex-col" style={{ background: 'var(--bg-base)' }}>
      <div className="flex-shrink-0 border-b px-4 py-4 sm:px-6" style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}>
        <div className="mb-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-[24px] font-bold sm:text-[26px]" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>Gestión de mesas</h1>
            <p className="mt-1 text-[13px] sm:text-[14px]" style={{ color: 'var(--text-muted)' }}>Plano del salón con estado operativo, reservas y servicio en curso.</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            {selected && selectedStatus && (
              <div className="rounded-[14px] border px-4 py-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
                <p className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>Mesa activa</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>{selected.name?.trim() || `Mesa ${selected.number.toString().padStart(2, '0')}`}</span>
                  <Badge variant={selected.status === 'available' ? 'success' : selected.status === 'occupied' ? 'warning' : selected.status === 'reserved' ? 'info' : 'muted'}>
                    {selectedStatus.label}
                  </Badge>
                </div>
              </div>
            )}
            <Button variant="primary" onClick={createNewTable} loading={isSyncing} disabled={!can('table.create')} className="justify-center">+ Agregar mesa</Button>
          </div>
        </div>

        {backendMessage && (
          <div className="mb-4 rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
            <p className="text-[12px] font-semibold" style={{ color: 'var(--warning)' }}>Estado de sincronización local</p>
            <p className="text-[11px] mt-1" style={{ color: 'var(--warning)' }}>{backendMessage}</p>
          </div>
        )}

        <div className="flex gap-3 overflow-x-auto pb-1">
          {([['all', 'Todas', tables.length, 'var(--text-primary)', 'var(--bg-card)'],
            ['available', 'Disponibles', stats.available, 'var(--success)', 'var(--success-bg)'],
            ['occupied',  'Ocupadas',  stats.occupied,  'var(--warning)', 'var(--warning-bg)'],
            ['reserved',  'Reservadas',  stats.reserved,  'var(--info)',    'var(--info-bg)'],
            ['cleaning',  'Limpieza',  stats.cleaning,  'var(--text-muted)', 'var(--bg-card)'],
          ] as const).map(([id, label, count, fg, bg]) => (
            <button
              key={id}
              onClick={() => setFilter(id as TableStatus | 'all')}
              className="flex items-center gap-2 px-3 py-2 rounded-[10px] border text-[12px] font-medium whitespace-nowrap transition-all duration-150 hover:brightness-105"
              style={{
                background: filter === id ? bg : 'transparent',
                borderColor: filter === id ? 'transparent' : 'var(--border)',
                color: filter === id ? fg : 'var(--text-muted)',
              }}
            >
              <span className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold" style={{ background: bg, color: fg }}>{count}</span>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
        <div className="mb-4 grid gap-3 xl:grid-cols-[1.15fr_0.85fr]">
          <Card>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Vista actual</p>
                <p className="mt-1 text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {filter === 'all'
                    ? `Visualizando las ${tables.length} mesas registradas del salón.`
                    : `Visualizando ${filtered.length} mesa${filtered.length === 1 ? '' : 's'} en estado ${STATUS_CONFIG[filter].label.toLowerCase()}.`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="success">{stats.available} libres</Badge>
                <Badge variant="warning">{stats.occupied} en servicio</Badge>
                <Badge variant="info">{stats.reserved} reservadas</Badge>
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex flex-col gap-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>Acción recomendada</p>
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {selected
                  ? `Trabaja sobre ${selected.name?.trim() || `Mesa ${selected.number.toString().padStart(2, '0')}`} desde el detalle para abrir servicio, actualizar datos o liberar el pedido.`
                  : 'Selecciona una tarjeta para gestionar detalles, abrir servicio, marcar limpieza o revisar el pedido activo.'}
              </p>
            </div>
          </Card>
        </div>

        {filtered.length === 0 ? (
          <Card>
            <div className="flex flex-col items-start gap-3 p-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[16px] font-semibold" style={{ color: 'var(--text-primary)' }}>No hay mesas en este estado</p>
                <p className="mt-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>Cambia el filtro para volver a ver todas las mesas o registra una nueva mesa desde esta pantalla.</p>
              </div>
              <Button variant="outline" onClick={() => setFilter('all')}>Ver todas</Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {filtered.map((table) => (
              <TableCard
                key={table.id}
                table={table}
                selected={selected?.id === table.id}
                onClick={() => { setSelected(table); selectTable(table.id); }}
              />
            ))}
          </div>
        )}
      </div>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Mesa ${selected.number.toString().padStart(2,'0')} — ${STATUS_CONFIG[selected.status].label}` : ''}
        width={540}
      >
        {selected && (
          <div className="p-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Nombre de la mesa"
                value={tableName}
                onChange={(event) => setTableName(event.target.value)}
                placeholder="Mesa 01"
              />
              <Select
                label="Tipo de ubicación"
                value={locationType}
                onChange={(value) => setLocationType(value as TableLocationType)}
                options={[
                  { value: 'mesa', label: 'Mesa' },
                  { value: 'barra', label: 'Barra' },
                  { value: 'terraza', label: 'Terraza' },
                  { value: 'salon', label: 'Salón' },
                ]}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Puestos"
                type="number"
                min={1}
                value={tableSeats}
                onChange={(event) => setTableSeats(event.target.value)}
              />
              <div className="flex items-end gap-2">
                <Button variant="ghost" onClick={() => { void moveSelectedTable(-1); }} disabled={!can('table.reorder') || isSyncing || tables.findIndex((table) => table.id === selected.id) <= 0} style={{ borderColor: 'var(--border)', border: '1px solid' }}>
                  Subir
                </Button>
                <Button variant="ghost" onClick={() => { void moveSelectedTable(1); }} disabled={!can('table.reorder') || isSyncing || tables.findIndex((table) => table.id === selected.id) >= tables.length - 1} style={{ borderColor: 'var(--border)', border: '1px solid' }}>
                  Bajar
                </Button>
              </div>
            </div>

            <Input
              label="Mesero asignado"
              value={waiterName}
              onChange={(event) => setWaiterName(event.target.value)}
              placeholder="Opcional"
              helper="Puedes dejarlo vacío si la atención es compartida."
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Reserva a nombre de"
                value={reservedFor}
                onChange={(event) => setReservedFor(event.target.value)}
                placeholder="Opcional"
              />
              <Input
                label="Hora de reserva"
                value={reservedAt}
                onChange={(event) => setReservedAt(event.target.value)}
                placeholder="19:30"
              />
            </div>

            <div className="flex items-center gap-2 text-[13px]">
              <IconUsers size={14} style={{ color: 'var(--text-muted)' } as React.CSSProperties} />
              <span style={{ color: 'var(--text-secondary)' }}>Capacidad: {selected.seats} puestos</span>
              {selected.waiter && <>
                <span style={{ color: 'var(--border-strong)' }}>·</span>
                <span style={{ color: 'var(--text-secondary)' }}>Mesero: <b>{selected.waiter}</b></span>
              </>}
            </div>

            {selectedOrder && (
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>Pedido #{selectedOrder.number}</p>
                <div className="space-y-1.5 rounded-[12px] border p-3" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} className="flex justify-between text-[13px]">
                      <span style={{ color: 'var(--text-primary)' }}>{item.quantity}× {item.productName}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>{formatCurrency(item.subtotal)}</span>
                    </div>
                  ))}
                  <div className="pt-2 mt-1 border-t flex justify-between font-bold text-[14px]" style={{ borderColor: 'var(--border)' }}>
                    <span>Total</span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
                      {formatCurrency(selectedOrder.total)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {confirmDelete && !selectedOrder && (
              <div className="rounded-[12px] border px-3 py-3" style={{ borderColor: 'var(--error)', background: 'var(--error-bg)' }}>
                <p className="text-[12px] font-semibold" style={{ color: 'var(--error)' }}>Confirmar eliminación</p>
                <p className="text-[11px] mt-1" style={{ color: 'var(--error)' }}>Esta acción eliminará la mesa del plano. Solo continúa si estás seguro.</p>
                <div className="flex gap-2 mt-3">
                  <Button variant="danger" onClick={deleteSelectedTable} disabled={isSyncing}>Sí, eliminar</Button>
                  <Button variant="ghost" onClick={() => setConfirmDelete(false)} disabled={isSyncing} style={{ borderColor: 'var(--border)', border: '1px solid' }}>Cancelar</Button>
                </div>
              </div>
            )}

            <div className="grid gap-2 pt-1 sm:grid-cols-2">
              <Button variant="primary" onClick={saveTableDetails} loading={isSyncing} disabled={!can('table.update')}>
                Guardar cambios
              </Button>

              {selectedOrder ? (
                <Button variant="danger" onClick={closeSelectedOrder} disabled={isSyncing || !can('order.close')}>
                  Cerrar pedido y liberar
                </Button>
              ) : selected.status !== 'available' && (
                <Button variant="ghost" onClick={() => updateStatus(selected.id, 'available')} style={{ borderColor: 'var(--border)', border: '1px solid' }} disabled={isSyncing || !can('table.status')}>
                  <IconCheck size={14} /> Marcar disponible
                </Button>
              )}

              {selected.status !== 'cleaning' && !selectedOrder && (
                <Button variant="ghost" onClick={() => updateStatus(selected.id, 'cleaning')} style={{ borderColor: 'var(--border)', border: '1px solid' }} disabled={isSyncing || !can('table.status')}>
                  Marcar limpieza
                </Button>
              )}
              {selected.status === 'available' && (
                <Button variant="primary" onClick={openSelected} loading={isSyncing} disabled={!can('table.open')}>
                  Asignar clientes
                </Button>
              )}
              {!selectedOrder && (
                <Button variant="danger" onClick={deleteSelectedTable} disabled={isSyncing || !can('table.delete')}>
                  <IconX size={14} /> Eliminar mesa
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
