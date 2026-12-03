# Fase 3 - Máquinas de estado

Estado: contrato funcional implementado en la API local, sujeto a validar sobre una copia representativa de la base antes de aplicar la migración 004 en datos activos.

## 1. Pedido: estado operativo

La dimensión operativa pertenece a cocina y sala; no se debe inferir del estado de pago. La transición final a `closed` la ejecuta caja únicamente después de liquidar el saldo.

```mermaid
stateDiagram-v2
  [*] --> open
  open --> preparing: cocina acepta / inicia preparación
  preparing --> ready: cocina termina
  ready --> picked_up: sala retira
  ready --> served: entrega inmediata
  picked_up --> served: mesero entrega al cliente
  served --> closed: caja confirma pago total
  closed --> [*]
```

| Desde | Hacia | Quién | Precondiciones y efectos |
|---|---|---|---|
| inexistente | `open` | Mesero/administrador o QR autorizado | Crear pedido local con sus líneas; asignar mesa cuando corresponda; persistir pedido, mesa e historial en una transacción. Un pedido QR debe seguir las reglas QR y adjuntarse a una sola cuenta elegible. |
| `open` | `preparing` | Cocina | Pedido existe y puede prepararse. El envío a cocina por sí solo puede ser un evento/alerta; el inicio de preparación es la transición de estado. |
| `preparing` | `ready` | Cocina | Guardar actor y hora; publicar evento local; activar señal `kitchen-ready`. |
| `ready` | `picked_up` | Mesero | Retiro físico; evento/historial. El permiso de ver la cola compartida no habilita a editar pedido ajeno. |
| `ready` | `served` | Mesero autorizado | Solo entrega inmediata, registrando actor y hora. |
| `picked_up` | `served` | Mesero autorizado | Confirmar entrega al cliente y pasar facturación a `payable`. |
| `served` | `closed` | Caja/administrador | Solo si saldo pendiente es cero y la transacción de pago/ledger fue aceptada localmente. Registrar historial, pago/movimiento y liberar/reasignar mesa de forma atómica. |
| `closed` | — | — | Terminal. No editar ni reabrir silenciosamente; correcciones requieren flujo explícito de reverso/autorización todavía por definir. |

`cancelled` no se agrega aún al conjunto de estados: faltan reglas aprobadas sobre quién cancela, hasta qué etapa, manejo de pagos/ingredientes y liberación de mesa. No se debe representar una cancelación como borrado.

### Compatibilidad actual

La API conserva `picked_up` como estado distinto de `ready`. La migración 004 agrega `kitchen_sent_at`: cocina solo recibe pedidos `open` enviados explícitamente por el mesero o enviados automáticamente desde QR; caja y administración pueden seguir todos los pedidos activos. No aplicar la migración a la base activa hasta validar el dry-run y contar con la copia representativa acordada.

## 2. Cobro y pagos

El estado de cobro es independiente del estado operativo y se persiste en un ledger de pagos.

```mermaid
stateDiagram-v2
  [*] --> in_progress
  in_progress --> payable: pedido servido
  payable --> paid: saldo = 0 / pago confirmado localmente
  payable --> partially_paid: abono / saldo > 0
  partially_paid --> partially_paid: abono / saldo > 0
  partially_paid --> paid: abono / saldo = 0
  paid --> [*]
```

| Estado | Significado y controles |
|---|---|
| `in_progress` | Consumo en preparación/servicio; no se permite cobrar la cuenta según las reglas vigentes. |
| `payable` | Se establece al servir la cuenta; caja puede cobrar con una sesión abierta. |
| `partially_paid` | Hay abonos y saldo pendiente; el pedido permanece `served`, activo y asociado a su mesa. |
| `paid` | Saldo pendiente cero; requiere registro durable de todos los pagos y movimiento de caja aplicable. Pedido pasa a `closed` en la misma transacción de cierre. |

### Pagos parciales y mixtos

La implementación permite abonos y varios medios:

```mermaid
stateDiagram-v2
  payable --> partially_paid: pago registrado / saldo > 0
  payable --> paid: pago registrado / saldo = 0
  partially_paid --> partially_paid: abono / saldo > 0
  partially_paid --> paid: último abono / saldo = 0
```

- `partially_paid` es un estado de cobro adicional del modelo; mientras exista saldo, el pedido operativo permanece `served`, no `closed`, y la mesa permanece ocupada si tiene cuentas activas.
- Cada tender genera su propio registro `payments` con método, monto aplicado en COP, cajero, hora e idempotency key. Un pago mixto son varios tender; una repetición de solicitud no duplica el registro. La suma aplicada nunca puede superar el saldo pendiente.
- Para efectivo se registran monto recibido y cambio; `recibido - cambio = aplicado`. Transferencia y tarjeta se confirman manualmente por caja después de verificar la recepción; no se afirma una confirmación automática del proveedor.
- Toda sesión de caja requiere saldo de apertura; el cierre guarda efectivo esperado, conteo real y diferencia de arqueo. No se puede registrar un cobro sin una sesión abierta.
- Un pago registrado no se elimina ni edita. Reversos/devoluciones requieren permiso administrativo, nuevo registro compensatorio, motivo, actor y referencia al original; el saldo de caja se actualiza con movimiento compensatorio.
- Un reverso posterior al cierre no reabre automáticamente la cuenta ni borra el hecho de que fue pagada. Si se requiere reabrir por error, debe existir un comando separado, explícito y autorizado; no forma parte del primer flujo.
- La división actual crea cuentas reales. Si un solo tender puede liquidar varias cuentas, activar `payment_allocations` y validar que las asignaciones sumen exactamente el pago.

La implementación requiere que pago, estado de cobro, cierre de pedido, movimiento de caja e historial se confirmen en una transacción SQLite; de lo contrario se revierte todo. La entrega a mesa cambia el pedido a `served` y solo entonces lo habilita para cobro; `picked_up` no es cobrable.

## 3. Mesa

`available`, `reserved`, `occupied` y `cleaning` son valores existentes. La ocupación se deriva de cuentas activas, no del foco `active_order_id`.

| Desde | Hacia | Causa | Invariante |
|---|---|---|---|
| `available` | `reserved` | Reserva confirmada | Debe existir una reserva vigente; el modelo completo de reservas queda para fase futura. |
| `available`/`reserved` | `occupied` | Apertura de primera cuenta | Pedido y mesa se actualizan juntos; abrir consume reserva. |
| `occupied` | `occupied` | Abrir/dividir cuenta adicional | Mesa sigue ocupada; no cambiar foco automáticamente al dividir sin acción explícita. |
| `occupied` | `occupied` | Cierre de una cuenta | Hay otra cuenta no cerrada; seleccionar la cuenta abierta más antigua como foco según regla vigente. |
| `occupied` | `available` | Cierre de última cuenta | Solo después de liquidar todo saldo de cuentas asociadas; liberar mesa en la misma transacción. |
| `available` | `cleaning` | Personal retira mesa de servicio | No puede haber pedidos activos ni reserva incompatible. |
| `cleaning` | `available` | Limpieza confirmada | Mesa vuelve al conjunto de servicio. |
| `reserved` | `available` | Reserva cancelada/vencida | Requiere evento auditable; las reglas completas de vencimiento están pendientes. |

El backend debe impedir una transición a `available` o `cleaning` mientras exista alguna cuenta no cerrada. La mesa se reconcilia contra pedidos en migración y restauración.

## 4. Plaza, instalación y transferencia de dispositivo

La autorización de dispositivo reemplaza al gate de activación global, pero no concede un rol de usuario. El contrato contiene `N` plazas; una transferencia debe tener secreto válido, aprobación del administrador y alerta.

### Estados separados

- **Plaza:** `active`, `suspended`, `revoked`, `expired`.
- **Instalación:** `pending`, `active`, `revoked`, `blocked`.
- **Transferencia:** `requested`, `awaiting_admin_approval`, `accepted_local`, `sync_pending`, `cloud_acked`, `rejected`, `conflict`.

La sincronización pendiente es una dimensión distinta de la autorización efectiva; un dispositivo nuevo no aparece como autorizado solo porque exista un request.

```mermaid
stateDiagram-v2
  [*] --> requested: nuevo dispositivo presenta secreto válido
  requested --> awaiting_admin_approval: registrar solicitud y alertar
  awaiting_admin_approval --> rejected: administrador rechaza
  awaiting_admin_approval --> accepted_local: administrador aprueba con nodo local accesible
  accepted_local --> sync_pending: revocar instalación anterior localmente y encolar evento
  sync_pending --> cloud_acked: nube confirma transferencia idempotente
  sync_pending --> conflict: slot cambió o autoridad rechaza
  conflict --> sync_pending: reconciliación administrativa
  cloud_acked --> [*]
  rejected --> [*]
```

Reglas obligatorias para transferencia:

1. Validar secreto en servidor con límite de intentos; jamás incluir secreto en APK, logs, errores, outbox ni telemetría.
2. Requerir aprobación de administrador del mismo tenant. Auditar solicitante, aprobador, slot y dispositivos afectados.
3. La autoridad que acepta debe cambiar el `current_installation_id` y revocar la anterior en una operación atómica.
4. Nodo local disponible sin WAN: se permite aceptación local aprobada; la revocación cloud queda en outbox. El nuevo dispositivo puede operar localmente con credencial nueva, y se muestra sincronización pendiente.
5. Sin nodo local ni nube: conservar solicitud como pendiente y bloquear el uso operativo del dispositivo nuevo. No afirmar que la plaza se transfirió.
6. La nube serializa solicitudes concurrentes por `slot_id` y comprueba la versión de plaza para evitar dos instalaciones activas.
7. Solicitud rechazada/expirada no altera al dispositivo vigente. La implementación de límites, notificaciones y recuperación de casos comprometidos debe probarse antes de producción.

### Rotación de secreto

- El administrador autenticado rota el secreto de la plaza; el valor anterior se invalida para nuevas vinculaciones y nunca se muestra ni envía otra vez.
- La instalación actualmente autorizada conserva su credencial y continúa funcionando. Rotar el secreto no es una transferencia ni revoca por sí solo el dispositivo actual.
- Toda transferencia posterior requiere el secreto nuevo, aprobación administrativa y alerta.
- Con nodo local pero sin WAN, la autoridad local puede aplicar la rotación y dejar la operación en outbox como pendiente cloud. Sin nodo ni nube, la solicitud queda pendiente y no se afirma que el secreto global haya sido rotado.

## 5. Usuario, sesión y autorización

| Entidad/estado | Transición | Regla |
|---|---|---|
| Invitación administrador `issued` | `consumed` / `expired` / `revoked` | Un uso, expiración y asociación a un tenant; la credencial final la define el cliente. |
| Usuario `active` | `disabled` | Solo administrador autorizado; invalidar sesiones locales activas. No borrar pedidos/auditoría del usuario. |
| Sesión `active` | `expired` / `revoked` | Asociada a usuario, terminal y dispositivo. Al expirar/revocar, rechazar comandos privados. |
| Permiso | validar en cada comando | El rol y permisos salen de SQLite; ocultar un módulo en UI no es autorización. |

La autoridad de usuarios empleados permanece local en la primera versión para permitir inicio de sesión offline. Solo se sincronizan identidades de administrador/metadatos que se aprueben; nunca se replica PIN o hash de PIN al cloud por defecto.

### Recuperación de administrador cloud

```mermaid
stateDiagram-v2
  [*] --> active
  active --> recovery_requested: correo verificado + código de un uso
  recovery_requested --> active: credencial restablecida / código rotado / sesiones cloud revocadas
  recovery_requested --> support_verification: ambos factores perdidos
  support_verification --> active: propiedad validada / enlace temporal de un uso
  support_verification --> rejected: propiedad no validada
  rejected --> [*]
```

Los códigos se guardan como hash, se invalidan al usarse y la recuperación se audita/notifica. La operación cloud puede requerir conexión; no debe bloquear el login local de los empleados ni sus operaciones contra el nodo autorizado.

## 6. Caja y ledger

- Caja: `open -> closed`; cierre requiere conteo real, hora, responsable y cálculo de diferencia. No reabrir una sesión cerrada; usar ajuste auditado.
- Movimientos: `recorded` es inmutable; ingresos y egresos se compensan con un movimiento nuevo. El balance se calcula con movimientos aceptados y saldo inicial, no con un valor de UI.
- No habilitar cobros si no puede guardarse pago, cierre de cuenta, movimiento y outbox en una sola transacción SQLite.
- Una falla al persistir cualquiera de esos registros revierte la operación completa y debe mostrarse como error explícito.
- El cierre de caja no equivale a sincronización cloud; una caja puede estar cerrada localmente con operaciones pendientes de ACK.

## 7. Alertas operativas

Las alertas no sustituyen el estado del pedido. `open -> resolved`; conservar el historial y actor/fecha de resolución.

| Tipo actual | Responsable | Fin de relevancia |
|---|---|---|
| `waiter` | Sala | Resolución explícita por sala. |
| `account` | Caja/administrador | Resolución al completar la acción de cobro/cuenta. |
| `customer-order` | Sala/cocina según cola | Pedido QR aceptado y visible en el flujo principal; no duplicar el pedido como alerta autónoma. |
| `kitchen-ready` | Derivada de pedido | Deja de mostrarse al pasar de `ready` a `picked_up` o `served`. |
| `device-transfer` | Administrador | Solicitud aprobada/rechazada y resultado comunicado; registrar alerta aunque la app no tenga red, una vez sincronizada. |

## 8. Outbox, inbox y sincronización

```mermaid
stateDiagram-v2
  [*] --> pending: commit local
  pending --> sending: worker toma operación
  sending --> acked: ACK cloud durable
  sending --> retryable_error: red / error temporal
  retryable_error --> pending: backoff vencido
  sending --> permanent_error: payload / autorización inválida
  sending --> conflict: conflicto de versión/autoridad
  conflict --> pending: resolución explícita y auditada
  acked --> [*]
  permanent_error --> [*]
```

- `operation_id` estable por evento; todos los reintentos conservan el mismo ID y payload.
- El Inbox tiene unicidad por `(tenant_id, operation_id)`: repetición devuelve el ACK original sin volver a aplicar el efecto.
- Marcar `acked` solo después de persistir el ACK local; nunca borrar una operación que no tenga ACK durable.
- `retryable_error` usa espera progresiva y límite operativo; el límite no borra la operación.
- Errores permanentes y conflictos quedan visibles para soporte/admin, con código seguro sin secretos.
- Pedido, pago y movimiento financiero se originan localmente y no se sobrescriben desde cloud. Cambios de catálogo/tema de nube requieren versión, precedencia y aceptación explícitas.
- Los clientes secundarios siguen usando la API local/SSE; SSE no reemplaza Outbox/Inbox durable.

## 9. Invariantes de consistencia a probar antes de despliegue

1. Un pedido confirmado actualiza pedido, líneas, estado de mesa, historial y outbox en una transacción.
2. Un cobro confirmado actualiza payment ledger, estado de cobro/pedido, movimiento de caja, mesa si corresponde, historial y outbox atómicamente.
3. No existe pedido `closed` con saldo positivo; no existe mesa `available` con cuenta activa.
4. Al pasar una cuenta a `paid`, los tender aplicados deben sumar exactamente el total COP; los reversos posteriores quedan como ajustes independientes y nunca reescriben el pago original.
5. Un `operation_id` repetido no duplica pedidos, pagos, movimientos ni transferencia.
6. Un tenant no puede leer ni alterar registros de otro tenant aunque conozca IDs.
7. La transferencia no crea más de una instalación activa por plaza, incluso con peticiones concurrentes y reintentos.
8. La app sin nodo ni nube conserva solo lectura/borrador y no muestra como confirmado un comando compartido pendiente.
9. Restaurar backup conserva estados y operaciones Outbox sin duplicar resultados al reconectar.
10. La recuperación de administrador no revela secretos ni afecta las sesiones operativas locales.
11. Los reportes aplican permisos por tenant/rol/sucursal; el acceso excepcional de soporte es temporal y auditable.
12. La purga respeta plazos financieros/logs y elimina o anonimiza también copias de respaldo al vencer su ventana.

## 10. Migración de importes históricos

```mermaid
stateDiagram-v2
  [*] --> prepared: respaldo consistente
  prepared --> legacy_read_only: pedido closed + paid
  prepared --> analyzed: pedido no terminal
  analyzed --> review_required: anomalías o diferencias
  review_required --> analyzed: resolución manual registrada
  analyzed --> ready_to_apply: conciliación sin diferencias pendientes
  ready_to_apply --> applied: aprobación y ventana de cambio
  legacy_read_only --> [*]
  applied --> [*]
```

- Solo se clasifican como históricos inmutables los pedidos `closed` y `paid`; sus importes `REAL` no se modifican.
- Los pedidos no terminales se convierten en copia aplicando redondeo aprobado a cada componente; el total se recalcula como suma de los componentes normalizados.
- Guardar fuente, importe normalizado y delta por componente; resolver cada discrepancia antes de pasar a `ready_to_apply`.
- Filas con estados inconsistentes o datos incompletos quedan bloqueadas para revisión manual. Cualquier diferencia pendiente detiene la migración.
- No importar a cloud ventas cerradas anteriores al corte hasta aprobar un backfill independiente.
