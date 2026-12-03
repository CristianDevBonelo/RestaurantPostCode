# Fase 1 - Requisitos funcionales

Estado: borrador para revisión. Esta especificación define el alcance funcional; no autoriza todavía cambios de código ni despliegues.

## 1. Objetivo y alcance

Mantener el POS existente y evolucionarlo a una solución local-first para restaurantes, con operación en LAN y sincronización HTTPS opcional hacia una API cloud y una base MariaDB alojadas en Hostinger. El POS local sigue siendo la autoridad de la operación diaria; la nube centraliza cuentas de clientes y recibe los datos que se acuerden para administración y consulta.

El producto tendrá una sola app instalable:

1. Una APK/interfaz web con los módulos de POS/caja, cocina, mesero y administración.
2. El rol y permisos de la sesión determinan las pantallas y acciones disponibles después del login.

Cada cliente tendrá un límite contractual de `N` dispositivos totales. Cada secreto corresponde a una plaza de dispositivo, no a un rol o tipo de app. La autorización del dispositivo es diferente del login operativo del empleado.

## 2. Actores

- **Operador de plataforma:** administra tenants, define el límite contractual de dispositivos, entrega secretos de plaza y provisiona la cuenta administradora inicial.
- **Administrador del restaurante:** configura el restaurante, personal, roles, sucursales y apariencia común.
- **Mesero:** administra mesas y pedidos permitidos, envía comandas y consulta su estado.
- **Cocina:** recibe comandas y actualiza estados de preparación.
- **Cajero:** consulta cuentas y registra pagos autorizados.
- **Dispositivo:** registra la app instalada bajo una plaza contractual y sincroniza su autorización cuando hay conexión; los roles son de sesión, no de APK.

## 3. Requisitos funcionales

### Identidad del restaurante y dispositivos

- **RF-001:** Cada restaurante cliente debe tener un identificador de tenant estable, asociado a sus sucursales y datos autorizados.
- **RF-002:** Cada tenant debe disponer del límite de `N` plazas de dispositivo establecido en su contrato, repartidas entre los equipos que ejecuten la única app.
- **RF-003:** El proveedor debe emitir un secreto de autorización por plaza, asociado a un tenant y a un límite contractual, sin asignarlo a un rol operativo.
- **RF-004:** El primer inicio debe presentar una animación de bienvenida del sistema integrada con la interfaz de autorización. El cliente ingresa el secreto de su plaza antes de iniciar sesión.
- **RF-005:** La autorización debe registrar instalación/dispositivo, tenant, fecha, estado y estado de sincronización. El tipo de app no determina el rol ni la cantidad de plazas.
- **RF-006:** Una plaza solo debe tener un dispositivo activo confirmado. Si el mismo secreto se ingresa en otro equipo, transfiere la plaza y revoca el dispositivo anterior en la autoridad disponible; la revocación cloud puede quedar pendiente offline.
- **RF-007:** El secreto de dispositivo no debe ser el PIN del empleado ni sustituir el login local, la sesión por terminal o el RBAC.
- **RF-008:** El sistema debe distinguir plaza/dispositivo activo, reemplazo pendiente de sincronización, revocado y rechazado.
- **RF-009:** La app debe mostrar errores recuperables cuando el secreto sea inválido, esté suspendido o pertenezca a otro tenant.
- **RF-010:** Se distribuirá una sola app con vistas condicionadas por rol/permisos. Ningún secreto de autorización debe incrustarse en el APK.

### Operación local y offline

- **RF-011:** El nodo local debe continuar permitiendo operar mesas, pedidos, cocina y caja cuando no haya acceso a Internet, usando SQLite local.
- **RF-012:** Los clientes dentro de la LAN deben comunicarse con el backend local mediante API y recibir actualizaciones operativas por eventos.
- **RF-013:** La UI debe distinguir datos confirmados localmente, operaciones pendientes de sincronización y errores de sincronización.
- **RF-014:** Si un comando no pudo persistirse en la autoridad correspondiente, no debe mostrarse como pedido, pago o cambio confirmado.
- **RF-015:** El comportamiento de una tablet sin conexión al nodo local debe definirse por comando: lectura cacheada, borrador pendiente o bloqueo. No se presume que todos los comandos sean seguros en cola.
- **RF-016:** Un reemplazo de dispositivo iniciado offline debe poder registrarse localmente como pendiente y sincronizarse después. El sistema debe advertir que la revocación cloud es eventual mientras no exista conectividad.
- **RF-017:** Si se pierde la respuesta de una operación ya persistida, el reintento debe ser idempotente y recuperar el resultado sin duplicar la operación.

### Datos y sincronización cloud

- **RF-018:** El backend local debe publicar cambios aceptados en una cola persistente de salida (outbox) transaccional.
- **RF-019:** Una API cloud debe validar tenant, dispositivo, sesión/origen y operación antes de almacenar una sincronización.
- **RF-020:** El backend cloud debe deduplicar operaciones mediante un identificador idempotente y confirmar explícitamente las aceptadas.
- **RF-021:** La sincronización debe conservar el historial operativo local aunque la nube no esté disponible.
- **RF-022:** La nube debe poder consultar por tenant autorizado el alcance aprobado de pedidos/líneas, pagos, cierres/movimientos de caja e inventario por movimientos cuando exista el módulo. Se excluyen PII de clientes y credenciales; consulta por rol/sucursal y retención objetivo se rigen por RN-041/RN-042, sujetos a validación técnica/legal antes de producción.
- **RF-023:** Ningún navegador o APK debe conectarse directamente a MariaDB; toda lectura/escritura cloud pasa por API autenticada.
- **RF-024:** La operación cloud nunca debe cambiar silenciosamente un pedido o pago local confirmado.

### Acceso operativo y configuración

- **RF-025:** Retirar el bloqueo de activación global existente de UI y API, incluyendo la migración compatible de la tabla local correspondiente.
- **RF-026:** Conservar login de empleados, sesiones por terminal, permisos efectivos por rol y auditoría.
- **RF-027:** El administrador puede configurar una apariencia común al restaurante, conservando el tema actual durante la migración.
- **RF-028:** La configuración visual y operativa se almacena localmente y su copia cloud se integra a la sincronización con alcance por tenant.
- **RF-029:** Los cambios de apariencia hechos offline permanecen disponibles localmente y se sincronizan después sin sobrescribir una edición más reciente sin una regla de versión.
- **RF-030:** El proveedor provisiona una cuenta inicial de administrador para cada cliente; el administrador gestiona los usuarios y roles de sus empleados desde la aplicación.
- **RF-031:** Después de autorizar el dispositivo y autenticar al usuario, la aplicación presenta solo las opciones correspondientes al rol/permisos existentes, conservando el flujo de sesión actual.

## 4. Fuera de alcance de esta definición inicial

- Reescribir el POS o sustituir la UI existente.
- Hacer que la nube sea requisito para cerrar pedidos o registrar pagos locales.
- Conectar las APK directamente a MariaDB.
- Elegir todavía una arquitectura final de API cloud (PHP o Node) sin verificar capacidades reales del hosting.
- Definir como seguro cualquier comando cuando la tablet no puede llegar ni a la nube ni al nodo local.

## 5. Trazabilidad

Los requisitos RF-001 a RF-010 y RF-030 a RF-031 corresponden a multiempresa, autorización de dispositivos y acceso por rol; RF-011 a RF-017 a operación offline; RF-018 a RF-024 a sincronización; RF-025 a RF-029 a transición de acceso y apariencia. La matriz de prueba se entrega en `docs/05-criterios-de-aceptacion.md`.
