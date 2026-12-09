# Fase 3 - Modelo de datos y diccionario

Estado: el modelo objetivo sigue pendiente de revisión; `cloud-api/schema.mysql.sql` contiene un baseline inicial importable para MariaDB 10.5+. No se ha aplicado en Hostinger ni está conectado a endpoints de sincronización.

## 1. Objetivos e invariantes

- Una sola app atiende a todos los roles. La sesión y el rol controlan la navegación; el servidor local autoriza cada comando.
- Cada restaurante opera desde un nodo local con SQLite. Una base local pertenece a un tenant, una sucursal y un nodo; no se comparten archivos SQLite entre restaurantes.
- SQLite es la autoridad para mesas, pedidos, cocina, pagos, caja, usuarios operativos y configuración aplicada. La pérdida de Internet no detiene la operación del nodo.
- MariaDB es multi-tenant y solo se consulta mediante API HTTPS. El cliente no recibe credenciales de MariaDB.
- Cada registro cloud propiedad de un cliente se particiona por `tenant_id`; las operaciones también identifican `branch_id`, `node_id` y un `operation_id` idempotente.
- Pedidos y pagos se escriben en SQLite en transacciones. El registro de outbox se confirma en la misma transacción; solo un ACK cloud durable permite marcarlo sincronizado.
- Pagos y movimientos contables son inmutables: correcciones se representan como reversos/movimientos compensatorios y quedan auditadas.
- Las tablas actuales usan identificadores de texto locales. Se conservan durante la migración; las nuevas operaciones usan UUID globales. La identidad cloud de un registro legado es `(tenant_id, node_id, local_id)`.
- Ninguna contraseña, PIN, secreto de plaza ni token de instalación se incluye en operaciones de sincronización, logs o datos analíticos.

## 2. Topología de persistencia

```mermaid
flowchart LR
  subgraph Branch["Sucursal / tenant"]
    App["App unica: POS, cocina, sala, caja y QR"]
    API["API local Node/Express"]
    SQLite[("SQLite del nodo")]
    App --> API --> SQLite
  end
  API -->|"HTTPS saliente: Outbox / Inbox"| CloudAPI["API cloud"]
  CloudAPI --> MariaDB[("MariaDB multi-tenant")]
  SalesSite["Sitio de venta del software"] --> SalesDB[("Datos comerciales separados")]
```

La base de clientes del producto (tenants, contratos y plazas) y las ventas del restaurante son dominios distintos. Si Hostinger obliga a usar una sola base física, deben seguir separadas por tablas, permisos y API; no se debe permitir al sitio de venta consultar directamente las tablas operativas sincronizadas.

## 3. Esquema existente observado

El esquema operativo SQLite todavía se declara al iniciar `server/index.js` mediante `CREATE TABLE IF NOT EXISTS` y alteraciones ad hoc. Se añadió un runner versionado separado para preparar la transición; aún no está integrado al arranque del servidor ni se ha aplicado a la base fuente. Las tablas encontradas antes de estas migraciones son:

| Tabla actual | Propósito / relación |
|---|---|
| `categories` | Categorías del catálogo. |
| `menu_items` | Productos del menú; referencia categoría. |
| `dining_tables` | Mesas, estado, reserva y foco del pedido activo. |
| `pos_orders` | Cuenta/pedido, mesa opcional, estados, totales y datos de servicio. |
| `pos_order_items` | Líneas con nombre y precio de producto guardados como snapshot; referencia pedido y producto. |
| `pos_order_status_history` | Historial de transiciones de pedido. |
| `service_alerts` | Alertas de sala/caja/QR asociadas opcionalmente a mesa y pedido. |
| `operational_settings` | Parámetros operativos del restaurante. |
| `design_theme_settings` | Apariencia común editable del restaurante. |
| `qr_table_settings` | Configuración QR por mesa. |
| `app_users` | Usuarios operativos locales. |
| `app_roles` | Roles y permisos locales. |
| `app_sessions` | Sesiones operativas por usuario/terminal. |
| `app_activation` | Estado global legado; la UI y las rutas API ya no lo usan como gate. La tabla y endpoints relacionados se conservan temporalmente por compatibilidad, separados de la futura autorización de dispositivos. |

### Brechas que condicionan el modelo

1. No existe ledger de pagos: la ruta actual de cobro cambia el estado de pedido/cobro, pero no registra monto, medio de pago, referencia ni movimiento de caja.
2. Los importes actuales se almacenan como `REAL`; `roundMoney` redondea a dos decimales. La regla objetivo de pesos enteros y mitad hacia arriba ya fue aprobada; la conversión histórica aún requiere conciliación y validación sobre una copia.
3. La lógica asigna IDs locales con fecha/aleatoriedad; estos no son un contrato de identidad global documentado. Para compatibilidad, no se reescriben los IDs históricos en una migración automática.
4. `mapOrder` traduce `picked_up` a `ready`; el modelo de API no expone de forma consistente el estado persistido que requieren sala y auditoría.
5. El estado se guarda como texto sin restricciones uniformes y los cambios de esquema no están versionados.
6. La activación global y los usuarios demo/PIN embebidos no satisfacen el modelo de seguridad de instalaciones y cuentas administradas. Su retirada y migración deben ser una fase controlada, no un borrado directo.

## 4. Modelo local propuesto

La tabla de entidades existentes sigue siendo autoridad local. Las siguientes tablas objetivo se están creando mediante migraciones aditivas y transaccionales. Las migraciones solo se han probado en fixtures; el CLI disponible hace dry-run sobre una copia temporal y no tiene modo de aplicar cambios a la base fuente.

| Entidad | Campos esenciales propuestos | Claves y reglas |
|---|---|---|
| `node_metadata` | `tenant_id`, `branch_id`, `node_id`, `schema_version`, `created_at` | Un registro por base local; `node_id` inmutable y globalmente único. |
| `device_installations` | `device_id`, `tenant_id`, `branch_id`, `slot_id`, `status`, `credential_hash`, `authorized_at`, `revoked_at`, `created_at` | `device_id` global; guardar solo hash de credencial revocable; una instalación activa por plaza y tenant. |
| `device_slot_cache` | `slot_id`, `slot_number`, `slot_status`, `current_device_id`, `authority_version`, `synced_at` | Caché validada de la autoridad; no concede permiso si está vencida/revocada según política aprobada. |
| `device_transfer_requests` | `request_id`, `tenant_id`, `slot_id`, `old_device_id`, `new_device_id`, `requested_by`, `approved_by`, `status`, `idempotency_key`, `created_at`, `resolved_at` | Una solicitud trazable e idempotente; requiere secreto válido y aprobación administrativa; nunca guardar el secreto en claro. |
| `app_users` (extensión) | `id`, `role_id`, `status`, `pin_hash`, `credential_version`, `updated_at` | Migrar el PIN a un hash adaptativo antes de producción; no sincronizar PIN/contraseña a cloud. |
| `app_sessions` (extensión) | `session_id`, `user_id`, `device_id`, `terminal_id`, `issued_at`, `expires_at`, `revoked_at` | Toda sesión está vinculada a un usuario y dispositivo autorizado; revocable. |
| `payments` | `payment_id`, `order_id`, `method`, `amount_applied_cop`, `amount_received_cop`, `change_cop`, `confirmation_source`, `external_reference`, `idempotency_key`, `cashier_user_id`, `created_at` | PK global; FK a pedido; una fila inmutable por instrumento/tender; clave idempotente única. Para efectivo, recibido menos cambio debe igualar monto aplicado. No almacenar PAN, CVV ni credenciales de pago. |
| `payment_reversals` | `reversal_id`, `payment_id`, `order_id`, `amount_cop`, `reason_code`, `reason_note`, `idempotency_key`, `created_by`, `authorized_by`, `created_at` | Registro compensatorio inmutable enlazado al pago original; las sumas reversadas no exceden el pago. |
| `payment_allocations` (si se aprueba pago compartido) | `allocation_id`, `payment_id`, `order_id`, `amount_cop` | Permite asignar un solo pago a varias cuentas. No es necesaria para el flujo actual de una cuenta por pedido. |
| `cash_sessions` | `cash_session_id`, `cash_register_id`, `status`, `opening_amount_cop`, `expected_amount_cop`, `counted_amount_cop`, `difference_amount_cop`, `opened_by`, `opened_at`, `closed_by`, `closed_at` | Una caja abierta por registro; montos enteros COP; al cerrar se requiere conteo y diferencia. |
| `cash_movements` | `movement_id`, `cash_session_id`, `payment_id`, `reversal_id`, `movement_type`, `amount_cop`, `reason_code`, `actor_user_id`, `created_at` | Append-only; efectivo y reversos en efectivo crean movimientos compensatorios; métodos no efectivos no alteran caja. |
| `sync_outbox` | `operation_id`, `tenant_id`, `node_id`, `device_id`, `entity_type`, `entity_id`, `operation_type`, `payload_version`, `payload_json`, `status`, `attempt_count`, `error_code`, `created_at`, `last_attempt_at`, `acknowledged_at` | PK/UNIQUE por `operation_id`; payload validado y libre de secretos. No borrar hasta ACK durable y política de retención. |
| `sync_inbox` | `operation_id`, `source`, `payload_hash`, `received_at`, `result` | `operation_id` único para aplicar una operación cloud una sola vez. |
| `sync_cursors` | `source`, `stream`, `cursor`, `updated_at` | Cursor durable por origen/flujo; actualizar junto con cambios aplicados. |
| `sync_conflicts` | `conflict_id`, `operation_id`, `entity_type`, `entity_id`, `local_version`, `remote_version`, `status`, `resolution`, `created_at`, `resolved_at` | Ningún conflicto financiero se resuelve con “última escritura gana”. |
| `audit_events` | `event_id`, `actor_user_id`, `device_id`, `action`, `entity_type`, `entity_id`, `metadata_redacted`, `created_at` | Registro append-only; datos sensibles excluidos; retención objetivo de 12 meses para logs operativos/de seguridad. |
| `legacy_money_conversion_audit` | `migration_version`, `entity_type`, `entity_id`, `field_name`, `source_decimal_text`, `normalized_amount_cop`, `delta_decimal_text`, `review_status`, `created_at` | Para los importes convertidos; los valores fuente también permanecen intactos en sus columnas históricas hasta que pase la verificación. |

### Transición de importes históricos

- Agregar columnas enteras COP para las operaciones nuevas y abiertas; los endpoints nuevos leen/escriben estas columnas, no las columnas `REAL` antiguas.
- Pedidos con `status = closed` y `billing_status = paid` se conservan sin cambios, de solo lectura y marcados como históricos/legacy. No se recalculan sus importes ni se usan para nuevas operaciones.
- El resto de filas se clasifica en una copia. Filas con estado incoherente, importes nulos o totales que no concuerdan quedan en revisión manual; no se convierten automáticamente por conveniencia.
- En filas migrables, se redondea cada componente con la regla aprobada, se recalcula el total como suma de componentes y se registra fuente, resultado y delta en auditoría. Una diferencia sin resolución bloquea el cutover.
- Decisión aprobada: no hacer backfill a cloud de ventas cerradas anteriores al corte. La sincronización ordinaria empieza con operaciones desde el corte acordado.

### Preflight de conciliación (2026-12-01)

Se tomó un snapshot consistente mediante SQLite Backup API, se analizó en una copia temporal de solo lectura y se eliminó la copia al terminar. No se escribió en `local-data/resto-pos.sqlite`.

- La copia contenía 14 tablas, 5 pedidos y 15 líneas; 5 pedidos no terminales, ningún `closed + paid` y ninguna combinación incoherente de esos estados. El tamaño coincide con el conjunto de cinco pedidos de arranque del proyecto; no demuestra cobertura de históricos reales.
- En esos cinco pedidos: cero discrepancias entre precio por cantidad y subtotal de línea; cero diferencias entre líneas y subtotal del pedido; cero diferencias entre total guardado y suma de componentes; cero deltas al redondear componentes según la regla aprobada; cero importes inválidos o pedidos sin líneas.
- Los casos de límite de redondeo `10.49 -> 10`, `10.50 -> 11`, `10.51 -> 11` y `0.50 -> 1` pasaron.
- La tabla `payments` todavía no existe. No fue posible conciliar pagos históricos ni comprobar la ruta de preservación de pedidos cerrados/pagados, porque la copia no contiene ninguno.

Resultado: el preflight sobre los datos disponibles no detecta discrepancias, pero **no autoriza una migración real** ni reemplaza la prueba sobre una copia representativa del restaurante. La preservación de ventas cerradas sigue sin prueba empírica; se decidió que permanecerán locales y no habrá backfill cloud.

### Estado de implementación de migraciones SQLite

- `001_legacy_baseline`: valida las tablas y columnas heredadas necesarias antes de migrar.
- `002_finance_cop`: agrega columnas COP; calcula una conversión auditable para catálogo, configuración y pedidos no terminales; preserva sin cambios las columnas monetarias y líneas de pedidos `closed + paid`; crea auditoría, pagos/reversos, caja y outbox. Pagos, reversos y movimientos de caja son append-only; la base rechaza importes por encima del saldo. Si encuentra estados o importes no conciliables, aborta la transacción.
- `003_sync_device_support`: crea metadatos de nodo, instalaciones/plazas, caché de plazas, solicitudes de transferencia, inbox, cursores, conflictos y auditoría; vincula opcionalmente las sesiones existentes a una instalación. Los eventos de auditoría son append-only.
- El gate global de activación ya se retiró de la interfaz y del backend local; se conservaron el estado/endpoint legado por compatibilidad. Esto no implementa ni simula autorización de dispositivo.
- `runMigrations` registra y aplica cada versión en transacción SQLite. `npm run test:db` prueba fixtures en memoria. `npm run db:migrate:dry-run -- --db <ruta> --dry-run` respalda la SQLite a un archivo temporal, migra solo esa copia y comprueba integridad SQLite y claves foráneas.
- La conversión de pedidos cerrados/pagados se valida en fixture, pero aún no con una copia representativa real. Ninguna migración se ejecuta al arrancar la API y ninguna se ha aplicado a `local-data/resto-pos.sqlite`.
- Esto es solo esquema y protección de datos: todavía falta integrar pagos, cierres, caja, outbox, autorización de dispositivos y sincronización con los endpoints de dominio. El ledger no hace funcional por sí solo el flujo de caja/POS.

### Relaciones locales

```mermaid
erDiagram
  CATEGORIES ||--o{ MENU_ITEMS : categoriza
  DINING_TABLES o|--o{ POS_ORDERS : agrupa
  POS_ORDERS ||--|{ POS_ORDER_ITEMS : contiene
  MENU_ITEMS ||--o{ POS_ORDER_ITEMS : snapshot
  POS_ORDERS ||--o{ POS_ORDER_STATUS_HISTORY : registra
  POS_ORDERS ||--o{ PAYMENTS : liquida
  CASH_SESSIONS ||--o{ CASH_MOVEMENTS : registra
  PAYMENTS o|--o{ CASH_MOVEMENTS : genera
  APP_ROLES ||--o{ APP_USERS : asigna
  APP_USERS ||--o{ APP_SESSIONS : autentica
  DEVICE_INSTALLATIONS ||--o{ APP_SESSIONS : autoriza
  DEVICE_INSTALLATIONS ||--o{ DEVICE_TRANSFER_REQUESTS : participa
```

Una división de cuenta debe seguir siendo un pedido/cuenta real en el backend, no un estado temporal del frontend. La mesa se considera ocupada mientras exista cualquier cuenta abierta; `active_order_id` solo es foco de interfaz.

## 5. Modelo cloud propuesto

Todas las tablas de negocio propiedad de un cliente llevan `tenant_id`; las entidades de sucursal llevan también `branch_id`. Las claves únicas de dominio incluyen el tenant donde corresponda. Aplicar autorización de tenant en API además de claves e índices: un ID adivinado no autoriza acceso.

| Entidad cloud | Campos esenciales propuestos | Claves y reglas |
|---|---|---|
| `tenants` | `tenant_id`, `display_name`, `status`, `created_at` | Cliente/restaurante que contrata el software. |
| `branches` | `branch_id`, `tenant_id`, `name`, `status` | UNIQUE `(tenant_id, branch_id)`; separar sucursales del mismo cliente. |
| `contracts` | `contract_id`, `tenant_id`, `device_limit`, `status`, `starts_at`, `ends_at` | `device_limit = N`; suspender no borra el historial del cliente. |
| `device_slots` | `slot_id`, `tenant_id`, `slot_number`, `status`, `secret_verifier`, `current_installation_id`, `version` | UNIQUE `(tenant_id, slot_number)`; secreto almacenado con verificador seguro y rotación auditada. |
| `device_installations` | `device_id`, `tenant_id`, `slot_id`, `branch_id`, `status`, `credential_hash`, `registered_at`, `revoked_at` | El slot referencia a lo sumo una instalación vigente. Conservar revocaciones para auditoría. |
| `device_transfer_requests` | `request_id`, `tenant_id`, `slot_id`, `old_device_id`, `new_device_id`, `requested_at`, `approved_by`, `status`, `resolved_at` | Aprobador debe ser administrador autorizado del mismo tenant. |
| `tenant_admin_accounts` | `account_id`, `tenant_id`, `email`, `email_verified_at`, `status`, `invitation_hash`, `invitation_expires_at`, `recovery_code_hash`, `recovery_code_used_at` | Provisión inicial por el proveedor; invitación y código de recuperación de un uso, guardar solo hashes. No sincronizar PIN local. |
| `nodes` | `node_id`, `tenant_id`, `branch_id`, `status`, `last_seen_at`, `schema_version` | Un nodo principal por sucursal en la primera entrega, salvo decisión futura. |
| `sync_inbox` | `tenant_id`, `operation_id`, `node_id`, `operation_type`, `payload_hash`, `result`, `received_at` | UNIQUE `(tenant_id, operation_id)`; repetir solicitud devuelve el resultado original. |
| `sync_cursors` | `tenant_id`, `node_id`, `stream`, `cursor`, `updated_at` | Cursores independientes por tenant/nodo/flujo. |
| `cloud_orders` | `tenant_id`, `branch_id`, `node_id`, `local_id`, número de pedido, `table_id` local, estados operativo/cobro, fechas de apertura/servicio/cierre, subtotal, descuento, impuestos, servicio, total en COP, actor seudonimizado y versión | UNIQUE `(tenant_id, branch_id, node_id, local_id)`; sin nombre de cliente, notas libres ni datos personales. La nube no modifica el pedido local. |
| `cloud_order_items` | Identidad local compuesta, pedido, producto/categoría, nombre de producto snapshot, cantidad, precio unitario COP, descuento/línea y subtotal COP | No incluir notas libres de línea. Mantener snapshot aunque cambie el catálogo. |
| `cloud_payments` | Identidad local compuesta, pedido, método, monto aplicado COP, recibido/cambio cuando aplique, estado, fecha, actor seudonimizado y referencia externa saneada opcional | Append-only y deduplicación por operación. No incluir PAN/CVV, credenciales ni referencias que expongan información personal. |
| `cloud_cash_sessions` / `cloud_cash_movements` | Identificadores, horas de apertura/cierre, saldo inicial, esperado/contado/diferencia, tipo y monto COP, pago asociado y actor seudonimizado | Motivos mediante códigos controlados; excluir notas libres y nombres de empleados. |
| `cloud_inventory_movements` (cuando el módulo esté implementado) | `tenant_id`, `branch_id`, `node_id`, `movement_id`, producto, cantidad/unidad, motivo controlado, actor seudonimizado y fecha | Se aprobó sincronizar movimientos, no sobrescribir saldos calculados. La implementación del módulo sigue siendo futura. |
| `cloud_audit_events` | `tenant_id`, `event_id`, actor seudónimo, dispositivo, acción, entidad, fecha y metadatos minimizados | Excluir secretos, PIN, tokens y contenido innecesario. |

La autorización cloud se resuelve en servidor usando tenant asociado a la credencial del nodo; no confiar en un `tenant_id` proporcionado libremente por el cliente. La réplica no habilita al sitio de venta a consultar los datos del restaurante.

## 6. Dinero, IDs, integridad e índices

### Dinero

- Decisión aprobada: campos `*_amount_cop` como enteros (`INTEGER` SQLite, `BIGINT` MariaDB), moneda fija `COP`; persistir pesos enteros. Usar aritmética decimal exacta; redondear cada componente monetario una sola vez al peso más cercano con mitad hacia arriba; calcular el total sumando componentes ya redondeados. No usar `REAL`/`float` como fuente de verdad.
- La conversión histórica desde `REAL` no se debe hacer con un `CAST` silencioso. Requiere respaldo verificable; conciliación de subtotal, descuento, IVA, servicio, total y pagos; reporte de discrepancias; prueba sobre copia y procedimiento de restauración.

### Integridad y retención

- FK SQLite activas y verificadas; `CHECK` para montos no negativos y dominios de estado aprobados.
- No borrar pedidos, pagos, auditoría ni transferencias con eliminación en cascada. Usar estados de anulación/reverso y retención explícita.
- UNIQUE local para números de pedido por sucursal/periodo según política definida; UNIQUE cloud para `(tenant_id, branch_id, node_id, local_id)` y `(tenant_id, operation_id)`.
- Índices locales propuestos: `pos_orders(status, opened_at)`, `pos_orders(table_id, status)`, `pos_order_items(order_id)`, `payments(order_id, created_at)`, `cash_movements(cash_session_id, created_at)`, `sync_outbox(status, created_at)`.
- Índices cloud propuestos: `(tenant_id, branch_id, created_at)`, `(tenant_id, node_id, local_id)`, `(tenant_id, operation_id)`, `(tenant_id, slot_number)` y cursores por tenant/nodo/flujo.

## 7. Secuencia y límites de migración

1. **Versión 1 - baseline local (implementada):** comprobar precondiciones del esquema heredado sin alterar registros.
2. **Versión 2 - COP y ledger local (implementada para pruebas):** agregar montos enteros, convertir catálogo/configuración y pedidos no terminales con auditoría y conciliación; crear pagos/reversos, caja y outbox. Los pedidos cerrados/pagados se excluyen.
3. **Versión 3 - identidad/sync local (implementada para pruebas):** crear metadatos del nodo, instalaciones, plazas, transferencias, inbox, cursores, conflictos y eventos de auditoría; asociar sesiones con dispositivo.
4. **Integración de dominio (pendiente):** hacer que comandos de pedidos/cobros actualicen estados, ledger, movimientos de caja y outbox en una sola transacción; aplicar autorización de dispositivo y sincronización idempotente.
5. **Cloud (pendiente):** validar capacidad/runtime de Hostinger, modelar tenancy y contratos, probar API e importación piloto antes de sincronizar datos reales.

Cada migración debe ser transaccional, versionada, con precondiciones/postcondiciones y pruebas sobre copia. En este momento las versiones solo se ejecutan en fixtures; el CLI obliga a `--dry-run`, crea una copia temporal y no ofrece modo de escritura a la fuente. No migrar `local-data/resto-pos.sqlite` ni datos reales hasta validar una copia representativa, resolver discrepancias y tener un respaldo restaurable. Hostinger y validación contable siguen siendo gates para producción cloud.

## 8. Elementos fuera de alcance de esta primera migración

Productos con recetas e ingredientes, implementación de inventario/ajustes/mermas, clientes/fidelización, reservas completas, domicilios/entregas, facturación fiscal electrónica y sincronización de nómina requieren sus propios campos, reglas y retención. Los movimientos de inventario están aprobados para sincronización cuando el módulo exista, pero no forman parte de la migración inicial del módulo actual. No se sincronizan datos personales de clientes. El recibo local de POS no debe presentarse como factura fiscal sin implementación y aprobación específicas.

## 9. Retención, reportes y recuperación

| Datos | Retención objetivo | Acceso |
|---|---|---|
| Detalle financiero: pedidos/líneas, pagos, cierres/movimientos de caja | 10 años desde cierre/registro; después borrar o anonimizar detalle y conservar agregados no reidentificables | Administrador del tenant; contador en lectura financiera; gerente limitado a su sucursal; caja solo caja. |
| Logs operativos y de seguridad | 12 meses; preservar más tiempo solo por incidente/obligación documentada | Acceso mínimo de administración/seguridad, auditado. |
| Acceso del proveedor | No rutinario | Soporte temporal, con aprobación del cliente, alcance mínimo y registro. |

Los plazos son objetivos seleccionados por el usuario y requieren validación contable/legal local antes de producción. Definir ventana de retención de backups para que la purga se propague también a copias. El tenant y la sucursal se validan en servidor para toda consulta; no basta con filtrar la interfaz.

Recuperación de administrador: correo verificado más código de un uso almacenado como hash; si se pierden ambos, soporte valida propiedad y genera un enlace temporal, único y auditado. Rotar códigos y revocar sesiones cloud tras recuperación; no interrumpir sesiones operativas locales de empleados. El secreto de plaza se rota, nunca se recupera; la rotación invalida el código anterior para nuevas vinculaciones y no revoca por sí sola la instalación vigente.
