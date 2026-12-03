# Reglas Operativas POS

Este documento fija las reglas funcionales base del sistema POS offline-first para mesas, pedidos, cocina, sala, caja y QR. La fuente de verdad operativa es la API local con SQLite.

## Principios

- Todo cambio funcional debe persistirse primero en SQLite.
- La mesa depende del pedido, no al revés. Una mesa esta ocupada si existe al menos una cuenta no cerrada.
- El estado operativo del pedido y el estado de cobro son dos dimensiones distintas.
- Los clientes de mesero, cocina, caja y QR solo sincronizan por la API local y eventos operativos.

## Estados Operativos Del Pedido

### open

- Responsable: mesero o administrador.
- Significa: la mesa ya tiene pedido abierto, pero cocina aun no inicia preparacion.
- Permite: agregar productos, ajustar comensales, dividir cuenta, transferir mesa y enviar la comanda completa a cocina.
- La cocina solo recibe pedidos `open` que tengan `kitchen_sent_at`; el mesero los envía al confirmar la comanda completa y los pedidos QR se envían automáticamente. Caja y administracion pueden consultar los pedidos activos aunque aun no hayan sido enviados.
- Prohibe: cobrar, cerrar, marcar listo.

### preparing

- Responsable: cocina.
- Significa: cocina ya tiene el pedido en produccion.
- Permite: avanzar a ready.
- Prohibe: cobrar, liberar mesa, cerrar cuenta.

### ready

- Responsable: cocina termina y entrega la cola a sala.
- Significa: el pedido esta listo para retiro.
- Permite: mesero marcar picked_up o served directo si la entrega es inmediata.
- Prohibe: cocina no debe seguir mutando el pedido salvo flujo excepcional futuro.

### picked_up

- Responsable: mesero.
- Significa: sala retiro fisicamente el pedido de cocina.
- Permite: marcar served.
- Prohibe: cobrar o volver a ready sin override administrativo.

### served

- Responsable: mesero.
- Significa: el cliente recibio el pedido en mesa.
- Permite: caja puede cobrar la cuenta mediante uno o varios abonos, en efectivo, transferencia y/o tarjeta.
- Efecto obligatorio: billing_status pasa a payable.

### closed

- Responsable: caja o administrador al registrar el pago.
- Significa: la cuenta fue pagada y queda fuera del flujo activo.
- Prohibe: cualquier cambio operativo o de cobro.

## Estados De Facturacion

### in_progress

- Aplica desde open hasta antes de served.
- Cocina y sala aun estan operando el consumo.

### payable

- Solo nace cuando la cuenta pasa a served.
- Caja puede procesar el pago si existe una sesion abierta de caja principal.

### partially_paid

- Se establece cuando uno o mas abonos dejan saldo pendiente.
- El pedido operativo permanece `served`, la cuenta sigue activa y la mesa permanece ocupada.
- Caja puede registrar mas abonos, sin superar el saldo pendiente.

### paid

- Nace cuando caja registra pagos cuyo total neto aplicado liquida el saldo.
- La cuenta queda `closed` y no se reabre ni libera su mesa si aun existen otras cuentas activas.

## Contrato De Mesa

- available: no tiene cuentas abiertas ni reserva vigente.
- reserved: existe reserva, pero aun no hay cuenta activa.
- occupied: existe al menos una cuenta no cerrada.
- cleaning: no hay cuentas abiertas y la mesa esta fuera de servicio momentaneo.
- Abrir un pedido consume la reserva y la mesa pasa a occupied.
- Una mesa nunca puede pasar a available o cleaning si conserva una cuenta activa.

## Propiedad Operativa Del Mesero

- Un mesero puede mutar solo mesas y pedidos asignados a su propia operacion.
- Si una mesa no tiene mesero asignado, cualquier mesero activo puede asumirla operativamente.
- Los meseros pueden ver una cola compartida de pedidos ready y picked_up para coordinacion de retiro y entrega.
- Ver un pedido compartido no habilita editarlo si la mesa sigue asignada a otro mesero.
- La transferencia formal de mesa cambia la responsabilidad operativa del pedido y de la mesa.

## Contrato De Cocina

- Cocina solo gobierna las transiciones open -> preparing -> ready.
- Cocina no cobra, no divide cuentas, no cambia mesero, no cambia mesa, no marca served.
- Sala gobierna ready -> picked_up -> served.

## Contrato De Caja

- Caja solo cobra cuentas `served` con billing_status `payable` o `partially_paid`, y requiere una sesion abierta de caja principal.
- Una sesion inicia con saldo de apertura y se cierra con conteo real; el sistema guarda efectivo esperado y diferencia de arqueo.
- Efectivo, transferencia y tarjeta pueden combinarse en un cobro. La caja confirma manualmente la recepcion de transferencias y pagos con datáfono; el sistema no afirma una confirmacion automatica del proveedor.
- Los abonos no liberan la mesa. Solo el saldo cero cierra la cuenta y permite liberar o reasignar la mesa.
- Caja no debe mutar estados de cocina ni de sala.
- Al pagar la ultima cuenta abierta de la mesa, la mesa vuelve a available.
- Si quedan otras cuentas abiertas, la mesa sigue occupied y debe seleccionar como activa la cuenta abierta mas antigua.

## Multiples Cuentas

- Las cuentas adicionales solo existen para pedidos asociados a mesa.
- La mesa puede tener varias cuentas abiertas simultaneamente.
- active_order_id es un foco operativo de UI, no la verdad unica del negocio.
- La verdad de ocupacion de mesa es la existencia de cualquier cuenta no cerrada.
- Al dividir cuentas, la nueva cuenta no debe volverse activa automaticamente salvo decision explicita del operador.

## Reglas QR

- Si allow_view_account es false, el QR publico no debe exponer cuentas, saldos ni activeOrder.
- Si allow_self_order es false, el QR no puede crear pedidos.
- Un pedido QR nuevo solo puede anexarse a una unica cuenta elegible en in_progress.
- Si la mesa tiene varias cuentas activas en progreso, QR debe bloquear nuevos pedidos hasta que el personal asigne una cuenta destino desde el POS.
- QR nunca debe anexar consumo a cuentas served, payable o paid.
- Si la mesa ya tiene mesero asignado, el seguimiento operativo posterior corresponde a ese mesero. Si no lo tiene, el pedido queda visible para toma operativa desde sala.

## Alertas Operativas

- waiter: la resuelve sala.
- account: la resuelve caja o administrador.
- customer-order: indica un pedido generado por QR y debe quedar visible para seguimiento operativo.
- kitchen-ready: funciona como senal operativa derivada del estado ready y deja de ser relevante cuando el pedido pasa a picked_up o served.

## Politica De Seguridad Operativa

- Ningun endpoint privado debe aceptar acciones sin un x-pos-terminal-id explicito.
- Todo endpoint privado debe exigir sesion operativa activa.
- Los permisos efectivos deben salir del rol persistido en app_roles, no solo del actor base.
- Las rutas publicas se limitan a salud general, catalogo publico y flujo QR definido como publico.