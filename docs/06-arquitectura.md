# Fase 2 - Arquitectura propuesta

Estado: objetivo de producto actualizado con la decisión del usuario de alojar el nodo local en una de las cuatro instalaciones Android. El servicio anfitrión, el descubrimiento LAN y la sincronización cloud siguen pendientes de prueba e implementación.

## 1. Decisión central

Usar una arquitectura local-first con dos autoridades separadas:

- **Nodo del restaurante:** una de las cuatro instalaciones Android autorizadas se designa como anfitrión local. La API y SQLite del anfitrión son la autoridad transaccional para mesas, pedidos, cocina, caja, pagos y usuarios operativos. Las otras instalaciones acceden por la red Wi-Fi local.
- **Servicio cloud del producto:** autoridad para tenants, contratos, plazas de dispositivos, aprovisionamiento de la cuenta administradora inicial y recepción de datos sincronizados.

La pérdida de Internet no detiene la operación si el anfitrión y la LAN siguen disponibles. Perder solo Internet no equivale a perder Wi-Fi. Si el anfitrión o la LAN fallan, los clientes no pueden confirmar operaciones compartidas contra SQLite. No se debe mostrar una operación como guardada si no la aceptó el anfitrión.

**Estado actual:** la API Node/Express existente se ejecuta como proceso separado y usa SQLite local; no está alojada dentro de la APK. Las tablas `sync_outbox`, `sync_inbox`, `sync_cursors`, `sync_conflicts`, `node_metadata`, `device_installations`, `device_slot_cache` y `device_transfer_requests` son cimientos de esquema, no un servicio Android, flujo de autorización ni sincronizador terminado.

## 2. Componentes

### App única

Una sola aplicación web instalable/PWA y un solo APK de Capacitor para todos los usuarios. El flujo recomendado es:

1. Primera instalación: bienvenida animada del sistema con una interfaz integrada para vincular el dispositivo mediante el secreto de su plaza.
2. Dispositivo autorizado: pantalla de acceso operativo existente.
3. Usuario autenticado: navegación y acciones derivadas del rol y permisos entregados por backend. El APK no cambia por rol.
4. QR público: conservar como ruta pública web de solo las capacidades configuradas; no confundirlo con una sesión de empleado ni consumir una plaza del APK sin una decisión explícita.

La animación debe mostrarse en el primer vínculo, ser breve y respetar `prefers-reduced-motion`. En aperturas posteriores se prioriza restablecer la sesión y conectar al nodo, sin obligar a repetir la animación.

### Nodo Android y API del restaurante

El objetivo es alojar el servicio operativo en una de las APK y conservar una sola SQLite autoritativa en el dispositivo anfitrión, en modo WAL. Antes de portar las rutas existentes se debe comparar y probar:

- Integrar un runtime Node compatible con Android y sus dependencias nativas, especialmente SQLite.
- Implementar un servicio Android nativo que exponga la API LAN y use SQLite Android, portando la lógica del dominio sin cambiar las reglas actuales.

No asumir que el backend Node actual puede ejecutarse dentro de Capacitor por el solo hecho de compilar la APK. La prueba inicial debe exponer salud/conectividad LAN y sobrevivir suspensión/reanudación; después se integra la operación POS.

La revision inicial muestra un posible bloqueo del camino Node embebido: las distribuciones Android consultadas de Node.js for Mobile Apps llegan a Node 18.20.4, mientras `better-sqlite3` 13 declara Node `>=22`. Para reutilizar Express se debe probar un runtime Android actualizado y compilar el addon SQLite con NDK; no asumir compatibilidad por similitud de API. La alternativa nativa evita esa incompatibilidad, pero requiere portar las rutas y reglas actuales.

El proyecto Android tiene `targetSdkVersion` 35. Cualquier servicio que deba alojar la API mientras la app no esta en primer plano debe cumplir los requisitos Android de foreground service, tipo declarado y permisos aplicables, ademas de mostrar una notificacion persistente. Validar en un telefono real y con distintos fabricantes; el build exitoso no demuestra continuidad del proceso.

Al alcanzar la fase funcional, el nodo local debe proporcionar:

- Autenticación local y sesiones por terminal.
- Autorización de dispositivo contra el estado local conocido.
- Casos de uso de mesas, pedidos, cocina, caja y administración.
- Persistencia transaccional SQLite y migraciones versionadas.
- Outbox de eventos cloud, auditoría y estado de sincronización, con el evento insertado en la misma transacción del cambio operativo.
- SSE local con cursor/reconexión para los clientes conectados.

Los clientes secundarios no comparten SQLite ni escriben entre sí: todos los comandos pasan por la API del anfitrión. La dirección del anfitrión debe poder encontrarse en la LAN; la primera entrega debe ofrecer un método explícito y fiable (por ejemplo, QR/IP) y no depender solo de descubrimiento automático.

Decisión aprobada para el MVP: un anfitrión designado manualmente y sin elección automática de líder. Si se desconecta, los clientes muestran modo sin autoridad y no confirman escrituras. La elección automática requeriría replicar estado, detectar líderes y evitar split-brain, y queda fuera del MVP.

### API y datos cloud en Hostinger

Usar MariaDB 10.5 como almacenamiento central detrás de una API HTTPS; ningún navegador o APK conecta directamente a MariaDB.

La captura de hPanel compartida muestra la opción **App web en Node.js**. Se selecciona Node/Express para la prueba de viabilidad de la única API cloud, separada del backend local SQLite. Esto no confirma por sí solo la versión de runtime, el acceso a MariaDB ni los límites de procesos del plan: hay que desplegar una prueba y comprobarlos. No mantener dos APIs cloud con la misma responsabilidad.

El servicio inicial `cloud-api/` solo expone liveness (`/api/health`) y readiness (`/api/ready`, consulta `SELECT 1`). No tiene todavía autenticación, esquema de dominio MariaDB, ingestión de eventos ni sincronización; no conectar la APK hasta completar esas capacidades.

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
| Internet caído, anfitrión Android y LAN disponibles | Operación completa en la SQLite del anfitrión; outbox permanece pendiente; reportar “guardado localmente, pendiente de nube”. |
| Wi-Fi sin acceso a Internet | Mismo comportamiento que Internet caído, siempre que los dispositivos sigan conectados entre sí y al anfitrión. |
| Anfitrión apagado o LAN interrumpida | Ningún cliente confirma pedidos, pagos o transiciones compartidas; solo puede mostrar caché y borradores no confirmados. |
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
- Un solo archivo SQLite es autoritativo en el anfitrión Android por restaurante/sucursal; las demás instalaciones mantienen solo caché y borradores de cliente.
- Añadir tenant/nodo/versión a los contratos donde sea necesario.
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

1. Comparar en una prueba de viabilidad el runtime Node movil (incluido Node >=22 + SQLite nativo) y un servicio Android nativo; comprobar acceso LAN sin Internet y persistencia minima.
2. Elegir e implementar el runtime del nodo, conservar la API y SQLite como única autoridad local e integrar primero mesas/pedidos/cocina/caja sin duplicar reglas.
3. Implementar vinculación, cuatro plazas, identidad por instalación, revocación local y auditoría.
4. Insertar operaciones outbox de forma transaccional y probar reintentos/idempotencia con un endpoint cloud de prueba.
5. Validar API HTTPS y ejecución de sincronización en Hostinger antes de producción.
6. Probar suspensión/reinicio del anfitrión, pérdida de Wi-Fi/Internet, restablecimiento, respaldos, concurrencia y fallos antes de distribuir APKs operativas.
