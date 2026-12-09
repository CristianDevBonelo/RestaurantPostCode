# Fase 2 - Registro de decisiones técnicas

Estado: registro de decisiones aprobadas y pendientes para revisión del propietario del producto. Ninguna decisión de esta página autoriza un despliegue.

## ADR-001 - Fuente de verdad operativa

- **Estado:** Aceptada como base de arquitectura para Fase 3; detalles de implementación pendientes.
- **Decisión:** El nodo local SQLite es autoridad para operaciones del restaurante; cloud almacena tenants/contratos y réplicas sincronizadas.
- **Motivo:** La pérdida de Internet no debe bloquear pedidos, cocina ni caja; los pagos no pueden sobrescribirse por conflicto cloud.
- **Consecuencia:** El nodo local requiere backups, migraciones, outbox durable y procedimientos de recuperación.

## ADR-002 - Una app con módulos por sesión

- **Estado:** Aprobada por el usuario como requisito; pendiente de diseño detallado.
- **Decisión:** Un APK/app para todos los roles. Tras login, sesión, rol y permisos controlan navegación y operaciones.
- **Motivo:** Evita distribuir APKs diferentes y conserva el flujo existente de usuarios y roles.
- **Consecuencia:** Se deben integrar las entradas actuales de POS/cocina/mesero sin duplicar reglas; el backend sigue autorizando cada acción.

## ADR-003 - Autorización por plazas de dispositivo

- **Estado:** Aprobada como requisito; el control de transferencia se actualizó por decisión del usuario.
- **Decisión:** El contrato define `N` dispositivos totales por cliente. Cada plaza tiene un secreto reutilizable; introducirlo en un equipo nuevo transfiere la plaza y revoca el dispositivo anterior según la autoridad disponible.
- **Motivo:** Limita instalaciones por contrato sin asignar licencias a roles o APK.
- **Controles aprobados:** transferir requiere secreto más aprobación del administrador; generar alerta; guardar hash, excluirlo del APK/logs, limitar intentos y permitir rotación.
- **Límite offline aprobado:** si el reemplazo no tiene acceso ni a nube ni al nodo local, queda pendiente y el dispositivo nuevo no se habilita hasta que una autoridad acepte la solicitud. Si ambos dispositivos no comparten autoridad, la revocación global instantánea no es posible.

## ADR-004 - Una API cloud y MariaDB en Hostinger

- **Estado:** Node.js seleccionado para una prueba de viabilidad; producción pendiente.
- **Datos disponibles:** plan Unlimited Web Hosting reportado, MariaDB 10.5 y HTTPS activo; la captura de hPanel muestra la opción para crear una App web Node.js. La captura no confirma runtime desplegado, conectividad a MariaDB ni límites del proceso. No hay base cloud de aplicación confirmada.
- **Decisión:** mantener el backend local Node/Express con SQLite y probar una única API cloud Node.js independiente con MariaDB. El servicio inicial solo comprueba liveness y acceso a DB. Antes de recibir datos se deben validar endpoint HTTPS, runtime, límites, reinicios, respaldos, tareas programadas y conectividad.
- **No hacer:** implementar dos APIs cloud paralelas con permisos/modelo distintos ni abrir acceso público directo a MariaDB.

## ADR-005 - Sincronización local-cloud

- **Estado:** Patrón, alcance de datos y política general de acceso/retención aprobados; validación legal/técnica y esquema final de payload pendientes.
- **Decisión:** Outbox transaccional local + API batch HTTPS + Inbox/clave única cloud + ACK idempotente y cursor de cambios.
- **Motivo:** Resiste reinicios, red intermitente y respuestas perdidas sin duplicar pedidos o pagos.
- **Alcance aprobado:** tenants/contratos/dispositivos, configuración y catálogo, snapshots de pedidos y líneas, pagos, cierres/movimientos de caja e inventario por movimientos cuando exista ese módulo. Se excluyen PII de clientes, nombres/correos de empleados, notas libres, credenciales, PIN, sesiones, tokens, secretos y datos completos de tarjetas; empleado usa ID seudonimizado por tenant.
- **Consecuencia:** La nube es eventual; la UI diferencia guardado local de sincronización confirmada. Retención/backups y permisos deben implementarse y probarse antes de producción.

## ADR-006 - Política de cliente aislado del nodo

- **Estado:** Aprobada por el usuario como requisito.
- **Decisión:** recursos/cache para lectura y borradores en IndexedDB; no confirmar pedidos, cobros ni cambios de estado compartido hasta que el nodo local los acepte.
- **Motivo:** En tablet aislada no se puede conocer la versión actual de mesa, cuenta, pago o inventario.
- **Alternativa:** habilitar comandos offline adicionales solo si se definen invariantes, reconciliación e idempotencia por operación, con aceptación explícita del riesgo.

## ADR-007 - Identidad administradora del cliente

- **Estado:** Propuesta.
- **Decisión:** El proveedor crea el tenant y genera una invitación de configuración de un solo uso para su administrador inicial; el cliente establece una credencial propia. El administrador crea empleados, asigna roles y credenciales operativas locales.
- **Motivo:** Cumple el provisionamiento solicitado sin contraseñas compartidas o conocidas por el soporte.
- **Pendiente:** definir recuperación de cuenta e identidad cloud/local del administrador. Los IDs operativos de empleados se seudonimizan para sincronización; no se replican sus nombres/correos ni perfiles por defecto.

## ADR-008 - Preservación del tema

- **Estado:** Aprobada por el usuario como requisito.
- **Decisión:** Mantener el editor visual y una configuración común a todo el restaurante, migrando tokens sin resetear valores.
- **Motivo:** Evita regresiones de apariencia y permite compartir la marca entre roles y dispositivos.
- **Consecuencia:** tema con versión e identidad de tenant; borradores offline no se pisan silenciosamente.

## ADR-009 - Retiro de activación global

- **Estado:** Gate global retirado de la UI y las rutas API locales; la autorización de dispositivo sigue pendiente de implementación.
- **Decisión:** La pantalla y el bloqueo global de activación ya no son requisito de acceso. Se conservan temporalmente la tabla `app_activation`, el endpoint legado y campos de respuesta por compatibilidad; no habilitan ni bloquean operaciones. La autorización de dispositivo será una función separada y no se simula con el estado legado.
- **Motivo:** El código fijo local actual no corresponde al modelo contractual de dispositivos.
- **Consecuencia:** se conserva login PIN, sesiones, permisos backend y auditoría. La autorización de dispositivo todavía debe implementarse antes de tratar la app como restringida por plaza; no exponer la API pública sin los controles de seguridad pendientes.

## ADR-010 - Precisión monetaria COP

- **Estado:** Aprobada por el usuario para el modelo de Fase 3.
- **Decisión:** Persistir importes como pesos enteros COP. Calcular con aritmética decimal exacta; redondear cada componente monetario una sola vez al peso más cercano, con mitad hacia arriba; totalizar sumando los componentes ya redondeados.
- **Consecuencia:** No usar `REAL`/`float` como fuente de verdad. Los importes existentes requieren respaldo, conciliación y validación de conversión; no se convierten con un cast automático.

## ADR-011 - Pagos parciales, mixtos y reversos

- **Estado:** Aprobada por el usuario para el modelo de Fase 3.
- **Decisión:** Permitir abonos y varios medios de pago. Cada tender es inmutable e idempotente; un pago aplicado no supera el saldo. Reversos/devoluciones crean movimientos compensatorios con enlace al original, motivo, permiso administrativo y auditoría.
- **Consecuencia:** El pedido continúa servido/parcialmente pagado hasta saldo cero; el cierre ocurre al liquidar la cuenta. Un reverso no reabre automáticamente un pedido cerrado; cualquier reapertura requiere operación explícita y autorizada.

## ADR-012 - Datos sincronizados a cloud

- **Estado:** Alcance y exclusiones aprobados por el usuario para el modelo de Fase 3.
- **Decisión:** Sincronizar metadatos de tenant/contrato/dispositivos, configuración/catálogo, pedidos y líneas, pagos, cierres/movimientos de caja e inventario por movimientos cuando se implemente. Seudonimizar IDs de empleados por tenant y excluir datos personales de clientes, nombres/correos de empleados, notas libres, credenciales, PIN, sesiones, tokens, secretos y datos completos de tarjetas.
- **Pendiente:** esquema técnico final de cada payload y validación de retención con contador/asesor local antes de producción (ver ADR-013 y ADR-014).

## ADR-013 - Retención de datos cloud

- **Estado:** Objetivo de producto aprobado; validación contable/legal local pendiente antes de producción.
- **Decisión:** detalle financiero por 10 años desde cierre/registro; logs operativos y de seguridad por 12 meses. Al vencer, borrar o anonimizar detalle y conservar agregados no reidentificables cuando sea posible.
- **Consecuencia:** backups deben respetar una ventana de purga; no crear copias indefinidas que eludan la retención.

## ADR-014 - Acceso a reportes cloud

- **Estado:** Aprobada por el usuario para el modelo de Fase 3.
- **Decisión:** admin ve el tenant; contador lectura financiera; gerente limitado a su sucursal; caja a sus reportes de caja; sala/cocina sin reportes financieros. El proveedor no tiene acceso rutinario.
- **Consecuencia:** cualquier soporte excepcional requiere aprobación temporal del cliente, alcance mínimo y registro auditable.

## ADR-015 - Recuperación de cuenta administradora

- **Estado:** Aprobada por el usuario para el modelo de Fase 3.
- **Decisión:** correo verificado más código de recuperación de un uso. Si ambos factores se pierden, soporte verifica propiedad y emite enlace temporal de un uso, con auditoría y notificación.
- **Consecuencia:** los códigos se almacenan solo como hash; la recuperación cloud no bloquea la autenticación local de empleados.

## ADR-016 - Rotación de secreto de plaza

- **Estado:** Aprobada por el usuario para el modelo de Fase 3.
- **Decisión:** nunca recuperar/revelar secreto existente. Administrador autenticado rota el secreto; el anterior se invalida para nuevas vinculaciones y la instalación activa conserva su credencial hasta una transferencia aprobada.
- **Consecuencia:** alerta y auditoría; sin autoridad local o cloud la solicitud queda pendiente, sin afirmar que la rotación global ya se completó.

## ADR-017 - Conciliación de importes históricos

- **Estado:** Estrategia seleccionada; preflight sobre los datos de arranque sin diferencias, pero falta una copia representativa con cierres históricos.
- **Decisión:** pedidos cerrados y pagados permanecen intactos y de solo lectura. Pedidos no terminales se migran a pesos enteros con mitad hacia arriba, conservando valores fuente/deltas y deteniendo el cutover ante diferencias no resueltas.
- **Consecuencia:** respaldo íntegro, comparación de conteos/totales, reporte por registro y revisión manual de anomalías antes de aplicar. El preflight encontró cinco pedidos no terminales de arranque y ninguno cerrado/pagado; no se modificó la base original.

## ADR-018 - Medios de pago iniciales

- **Estado:** Aprobada por el usuario para la primera entrega.
- **Decisión:** registrar efectivo, tarjeta en datáfono externo y transferencia bancaria. Sin integración externa, cajero confirma manualmente la recepción; se etiqueta como registro manual, no como confirmación de proveedor. Los pagos parciales/mixtos se componen de tenders separados.

## ADR-019 - Backfill de ventas cerradas a cloud

- **Estado:** Aprobada por el usuario.
- **Decisión:** No cargar a cloud los pedidos cerrados anteriores a la fecha de corte. Permanecen en SQLite local; los reportes cloud empiezan desde el corte acordado.

## ADR-020 - Inicio controlado de migraciones

- **Estado:** Aprobada por el usuario.
- **Decisión:** crear migraciones SQLite versionadas y probarlas sobre copias/fixtures; no aplicar a una base real hasta validar una copia representativa y respaldo restaurable. La migración local puede avanzar ahora. Hostinger y validación contable son puertas previas a producción cloud, no bloquean el desarrollo local.

## ADR-021 - Anfitrión local dentro de una instalación Android

- **Estado:** Objetivo aprobado por el usuario; prueba técnica e implementación pendientes.
- **Decisión:** una de las cuatro instalaciones Android licenciadas se designa como anfitrión local del restaurante. Ese dispositivo alojará la API operativa y la única SQLite autoritativa; las otras instalaciones se conectarán por Wi-Fi. El anfitrión también cuenta dentro del límite de cuatro plazas.
- **Comportamiento offline:** perder Internet no detiene la operación mientras anfitrión y LAN sigan disponibles. El anfitrión guarda localmente y sincroniza con Hostinger después. La autoridad local aplica revocaciones a los dispositivos que contacten esa LAN; un dispositivo aislado no recibe una revocación hasta reconectarse o vencer su autorización.
- **Implementación actual:** el servidor Node/Express aún se ejecuta como proceso separado y no está integrado en la APK. Las tablas SQLite de dispositivo/outbox/inbox son cimientos de esquema, no un servicio Android ni un proceso de sincronización.
- **Consecuencia:** primero validar un servicio Android persistente, conectividad LAN y almacenamiento en SQLite. El runtime del anfitrión debe elegirse con una prueba de viabilidad; no duplicar lógica financiera ni afirmar soporte productivo antes de probar suspensión y reinicio.

## ADR-022 - Caída del anfitrión y elección de líder

- **Estado:** Aprobada por el usuario para el MVP.
- **Decisión:** usar un anfitrión fijo/designado, sin elección automática de líder. Si deja de estar disponible, los clientes pueden mostrar datos cacheados y borradores, pero no confirmar escrituras compartidas.
- **Motivo:** promover otro dispositivo sin replicación y coordinación puede crear dos SQLite escritoras, duplicar ventas o perder cambios.
- **Alcance:** la promoción automática de un anfitrión de respaldo queda fuera del MVP. Si se requiere en una fase futura, diseñar replicación y protección contra split-brain antes de habilitarla.

## ADR-023 - Runtime del servidor dentro de Android

- **Estado:** Pendiente de prueba comparativa; no se ha seleccionado implementación.
- **Hechos verificados:** la app usa Node.js 22 en desarrollo y `better-sqlite3` 13 requiere Node `>=22`. La distribución Android revisada de Node.js for Mobile Apps llega a Node 18.20.4. Un runtime compatible con Android no garantiza que el addon SQLite compile ni que las rutas Express sobrevivan a la política de procesos Android.
- **Opción A:** Node embebido para reutilizar Express; requiere probar runtime >=22, NDK, `better-sqlite3`, Capacitor y servicio de primer plano.
- **Opción B:** servicio Android nativo y SQLite del sistema; encaja con el ciclo de vida Android, pero requiere portar los contratos/rutas y reglas del backend sin duplicar la lógica financiera.
- **Decisión de trabajo:** hacer un spike comparativo que solo pruebe salud LAN, persistencia minima y suspensión/reanudación. No migrar ventas reales ni escoger la arquitectura definitiva hasta medir ambas rutas en un dispositivo real.
- **Referencia de plataforma:** el proyecto tiene `targetSdkVersion` 35; revisar los tipos, permisos y notificación requeridos por los servicios foreground de Android 14+.

## Validaciones técnicas que siguen pendientes

1. Completar el spike de ADR-023 en un dispositivo Android anfitrión y una APK cliente: runtime, SQLite, LAN, falta de WAN y suspensión/reinicio.
2. Aprobar la política de caída del anfitrión y confirmar si se requiere elección automática de líder.
3. Desplegar la prueba Node.js de `cloud-api/` en Hostinger y verificar runtime, HTTPS, MariaDB y límites; implementar autenticación, esquema y sync solo después de comprobar el entorno.
4. Validar con contador/asesor local el objetivo de retención financiera de 10 años y probar la purga de backups antes de sincronizar producción.
5. Implementar y probar recuperación/rotación con enlaces/códigos de un uso, notificaciones, límites de intentos y auditoría.
6. Probar la migración sobre una copia representativa del restaurante. La base actual contiene datos de arranque y no permite probar cierres/pagos históricos.
7. Definir el corte de sincronización cloud y payloads finales al implementar la API cloud.
