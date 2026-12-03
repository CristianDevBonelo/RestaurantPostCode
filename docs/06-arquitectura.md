# Fase 2 - Arquitectura propuesta

Estado: propuesta para revisión. No implica implementación, despliegue ni creación de bases de datos.

## 1. Decisión central

Usar una arquitectura local-first con dos autoridades separadas:

- **Nodo del restaurante:** autoridad transaccional para mesas, pedidos, cocina, caja, pagos y usuarios operativos. Conserva SQLite local.
- **Servicio cloud del producto:** autoridad para tenants, contratos, plazas de dispositivos, aprovisionamiento de la cuenta administradora inicial y recepción de datos sincronizados.

La pérdida de Internet no detiene la operación del nodo local. La pérdida del nodo local es un problema distinto: la aplicación puede consultar caché y guardar borradores, pero no confirmar comandos que requieren estado compartido sin una autoridad disponible.

## 2. Componentes

### App única

Una sola aplicación web instalable/PWA y un solo APK de Capacitor para todos los usuarios. El flujo recomendado es:

1. Primera instalación: bienvenida animada del sistema con una interfaz integrada para vincular el dispositivo mediante el secreto de su plaza.
2. Dispositivo autorizado: pantalla de acceso operativo existente.
3. Usuario autenticado: navegación y acciones derivadas del rol y permisos entregados por backend. El APK no cambia por rol.
4. QR público: conservar como ruta pública web de solo las capacidades configuradas; no confundirlo con una sesión de empleado ni consumir una plaza del APK sin una decisión explícita.

La animación debe mostrarse en el primer vínculo, ser breve y respetar `prefers-reduced-motion`. En aperturas posteriores se prioriza restablecer la sesión y conectar al nodo, sin obligar a repetir la animación.

### API del restaurante

Mantener el backend Node.js/Express existente como servicio local, con SQLite en modo WAL. Adaptarlo por capas y módulos sin reemplazarlo de una vez:

- Autenticación local y sesiones por terminal.
- Autorización de dispositivo contra el estado local conocido.
- Casos de uso de mesas, pedidos, cocina, caja y administración.
- Persistencia transaccional SQLite y migraciones versionadas.
- Outbox de eventos cloud, auditoría y estado de sincronización.
- SSE local con cursor/reconexión para los clientes conectados.

El backend local puede operar por LAN sin depender del proveedor cloud. Solo el nodo local accede a su archivo SQLite.

### API y datos cloud en Hostinger

Usar MariaDB 10.5 como almacenamiento central detrás de una API HTTPS; ningún navegador o APK conecta directamente a MariaDB.

Con los datos actuales del panel (MariaDB/HTTPS disponibles, Node sin identificar/configurar), la opción de despliegue más compatible inicialmente es una API REST PHP en el hosting compartido. Se debe validar una ruta mínima de prueba antes de decidirla. Si Hostinger confirma una aplicación Node persistente y mantenible, se puede escoger Node para la API cloud, aprovechando el ecosistema existente. No mantener dos APIs cloud con la misma responsabilidad.

La API cloud administra:

- Tenants, datos comerciales básicos y estado del contrato.
- Límite `N` de plazas/dispositivos y secretos asociados.
- Emisión/provisionamiento de cuenta administradora inicial.
- Ingreso idempotente y consulta autorizada de lotes de sincronización.
- Consultas cloud de ventas/datos que el producto apruebe.

El sitio de venta y la API pueden estar en el mismo proveedor, pero se separan por origen/subdominio, credenciales, permisos y responsabilidades. La base comercial no se publica al frontend; las tablas sincronizadas de POS no se editan desde el sitio de venta.

## 3. Identidad, autorización y roles

Separar tres credenciales:

1. **Secreto de plaza de dispositivo:** lo entrega el proveedor al cliente según `N`; se introduce durante el vínculo inicial o el reemplazo. No es un usuario ni un rol.
2. **Credencial de instalación:** se genera para una instalación/dispositivo y se revoca al transferir su plaza.
3. **Cuenta de usuario:** la cuenta administradora inicial se provisiona para el tenant; después el administrador crea empleados, PIN/credenciales y roles locales.

Un secreto reutilizado en otro equipo solicita transferir la plaza. Si nube está disponible, la nube aplica el reemplazo de forma serializada. Si Internet falla pero el nuevo equipo llega al nodo local, este puede aceptar la transferencia localmente, revocar allí el token anterior y encolar la revocación cloud en la misma transacción.

**Límite inevitable:** si el nuevo equipo no puede contactar ni al nodo local ni a la nube, no existe autoridad común capaz de validar el secreto y revocar inmediatamente una instalación en otra red. Se puede guardar una solicitud pendiente, pero durante ese intervalo el anterior puede seguir funcionando. No se debe mostrar la transferencia como confirmada hasta que alguna autoridad la acepte.

Como el secreto es reutilizable, es una credencial de transferencia de alto impacto. Recomendación: no guardarlo en el dispositivo ni en logs; usar alta entropía, rate limit, alertas al administrador y un paso de confirmación para reemplazos desde equipos nuevos. Debe existir rotación/bloqueo desde el proveedor para un secreto comprometido.

La UI puede ocultar módulos, pero el backend vuelve a validar rol y permiso en cada operación. La autorización del dispositivo nunca concede permisos de administrador.

## 4. Operación offline por escenarios

| Escenario | Comportamiento recomendado |
| --- | --- |
| Internet y nodo local disponibles | Operación normal contra SQLite local; sincronización cloud en segundo plano. |
| Internet caído, nodo local y LAN disponibles | Operación completa del restaurante; outbox permanece pendiente; reportar “guardado localmente, pendiente de nube”. |
| App sin acceso al nodo local, con datos cacheados | Permitir lectura cacheada y borradores locales claramente pendientes. No confirmar envío a cocina ni pago hasta recibir aceptación del nodo. |
| Nodo local caído | Modo degradado de lectura/borradores, si existe caché suficiente; no confirmar estado compartido, pagos o cierres. Restaurar el nodo desde backup antes de reanudar escrituras. |
| Reemplazo de dispositivo sin WAN pero con nodo local | La autoridad local registra la transferencia y revocación local; cloud se actualiza al reconectar. |
| Reemplazo sin WAN ni nodo local | Mantener solicitud pendiente o exigir conectividad a una autoridad. La revocación inmediata entre redes aisladas no es garantizable. |

Usar IndexedDB para caché de lectura y borradores del cliente web, y Service Worker para recursos estáticos. No convertir la cola del navegador en fuente de verdad de ventas. Al reconectar, el nodo local revalida permisos, mesa, precio, estado y duplicidad antes de aceptar el borrador.

## 5. Contrato de sincronización

Implementar Outbox/Inbox:

1. Una operación del dominio se confirma en SQLite junto a su registro outbox.
2. Un worker del nodo local envía lotes al API cloud mediante HTTPS saliente.
3. Cada operación lleva `operationId`, `tenantId`, `nodeId`, `deviceId`, versión, fecha, entidad y payload validado.
4. MariaDB impone unicidad de `operationId`; el ACK enumera operaciones aceptadas, duplicadas o rechazadas.
5. El nodo local elimina/marca sincronizada una operación solo después de ACK persistido.
6. Los reintentos usan espera progresiva; errores permanentes y conflictos quedan consultables.
7. El nodo local descarga cambios administrativos/configuración por cursor y aplica versiones, sin revertir pedidos o pagos locales.

El nodo local inicia conexiones salientes; no se necesita publicar su base SQLite ni abrir puertos de entrada desde Internet. SSE se conserva para sincronización entre pantallas de la LAN; no sustituye el protocolo durable cloud.

Alcance aprobado para sincronización:

- Tenant, contrato, sucursales, nodos y estado de plazas/instalaciones.
- Configuración y catálogo necesarios para operación/reportes.
- Pedidos y líneas: identidad local compuesta, sucursal/mesa identificada localmente, fechas, estados, cantidades, snapshots de producto/precio, descuentos, impuestos, servicio y totales.
- Pagos: medio, monto aplicado, estado, fechas y referencia externa solo si está permitida; sin datos completos de tarjetas.
- Cierres y movimientos de caja; movimientos de inventario cuando el módulo esté implementado.
- Identidad del empleado seudonimizada por tenant. No sincronizar nombres/correos de empleados, datos personales de clientes, notas libres, PIN/hashes, sesiones, tokens, secretos de dispositivos ni borradores de navegador como ventas confirmadas.

La retención aprobada como objetivo es 10 años para detalle financiero y 12 meses para logs operativos/de seguridad; al vencer, borrar o anonimizar el detalle y conservar agregados no reidentificables. El plazo financiero requiere validación con contador/asesor local antes de producción. La API aplica minimización, validación de esquema, aislamiento por tenant y permisos de reporte por rol/sucursal.

## 6. Persistencia y evolución

- Mantener SQLite como almacenamiento operativo local; mantener MariaDB como persistencia cloud multi-tenant.
- No sustituir SQLite por MariaDB local ni conectar clientes secundarios a la base.
- Añadir tenant/nodo/versión a los contratos donde sea necesario; cada instalación física sigue aislada localmente por su propia base.
- Sustituir alteraciones ad hoc de esquema por migraciones versionadas para SQLite y MariaDB.
- Respaldar SQLite con mecanismo compatible con WAL; definir backups cloud independientes y ensayar restauración.
- Migrar la fila de tema actual a una configuración común por restaurante sin perder valores o borradores locales.

## 7. Seguridad y operación

- Hash seguro para PIN y secretos de plaza; secretos fuera del APK, `.env`, repositorio, logs y analítica.
- Tokens de instalación revocables; login operativo local y RBAC persistidos en el nodo.
- API cloud con HTTPS, validación de tenant en servidor, límites de intentos, rate limits, CORS explícito, auditoría y secretos protegidos.
- Cuenta administradora inicial por tenant con invitación de uso limitado y configuración de credencial por el cliente; nunca contraseñas iguales conocidas por soporte.
- Recuperación de administrador mediante correo verificado y código de un uso; si ambos se pierden, soporte verifica propiedad y emite enlace temporal auditado. La recuperación cloud no bloquea la autenticación local de empleados.
- El secreto de plaza se rota, nunca se recupera/reenvía. Rotarlo invalida nuevas vinculaciones con el secreto anterior sin desconectar por sí solo la instalación activa; transferir la plaza sigue requiriendo aprobación.
- Soporte del proveedor no consulta reportes de restaurante rutinariamente. Una intervención excepcional requiere aprobación temporal del cliente, alcance mínimo y auditoría.
- Backups probados, migraciones controladas, monitoreo de ACK/errores y procedimiento de rotación.
- Separar reportes de datos sincronizados y ventas locales pendientes.

## 8. Estrategia de entrega

1. Fase 2: aprobar esta arquitectura y sus decisiones.
2. Fase 3: definir modelo de datos, estados, versiones y migraciones.
3. Fase 4: comprobar runtime real de Hostinger y preparar entorno sin secretos en Git.
4. El gate global de activación ya se retiró de la UI y las rutas locales; la autorización real de dispositivos/plazas sigue como función separada pendiente, sin bloquear ni simular acceso durante esta transición.
5. Añadir outbox y sincronización por un conjunto pequeño de datos, probar duplicados/fallos y ampliar por módulo.
6. Unificar navegación de la app por sesión/rol conservando las pantallas actuales.
