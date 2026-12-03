# Fase 1 - Reglas de negocio

Estado: borrador para revisión. Las reglas operativas de mesas, pedidos, cocina y caja existentes en `reglas-operativas-pos.md` se mantienen; las decisiones de moneda, pagos y alcance de sincronización añadidas abajo fueron seleccionadas por el usuario para el modelo de Fase 3.

## Tenants y sucursales

- **RN-001:** Cada restaurante es un tenant independiente; cada sucursal pertenece a un tenant.
- **RN-002:** La identidad autenticada y el permiso determinan el tenant/sucursal accesible. Un identificador enviado por el frontend nunca autoriza acceso por sí solo.
- **RN-003:** No se comparte información entre tenants en consultas, eventos, exportaciones, reportes ni sincronización.
- **RN-004:** Las operaciones de ventas y operación local se confirman primero en el nodo del restaurante; la nube recibe copias autorizadas y no reemplaza automáticamente el estado local.

## Autorización de dispositivos

- **RN-005:** La autorización de instalación no es la activación global actual y no es una cuenta de usuario. Los empleados siguen autenticándose con su sesión y rol operativo.
- **RN-006:** Cada tenant dispone de `N` plazas de dispositivo totales de acuerdo con su contrato. Las plazas se comparten entre los roles y módulos de una sola app.
- **RN-007:** Cada plaza tiene como máximo un dispositivo activo confirmado en una misma autoridad.
- **RN-008:** Cada secreto reutilizable identifica una plaza concreta de un tenant; no representa un rol, usuario o APK distinto.
- **RN-009:** Un secreto inválido, suspendido o de otro tenant se rechaza sin modificar la asociación activa.
- **RN-010:** Si el mismo secreto se introduce en un dispositivo nuevo, la plaza se transfiere al nuevo dispositivo y el anterior se revoca en la autoridad que acepte la transferencia. La operación no aumenta `N`.
- **RN-011:** Emisión, uso, transferencia, rotación y revocación se registran en auditoría sin guardar el secreto en texto claro.
- **RN-012:** El servidor entrega credenciales/tokens de instalación distintos del código de alta; una credencial revocada no recupera validez por reinstalar el APK.
- **RN-013:** Una animación de bienvenida del sistema incluye la interfaz de autorización al inicio de la app única. Tras vincular el dispositivo, el usuario continúa con login operativo normal.

## Offline y reemplazo de dispositivos

- **RN-014:** La caída de Internet no detiene operaciones ya autorizadas por el nodo local.
- **RN-015:** Una activación/reemplazo offline se etiqueta como pendiente de sincronización y no se informa como registrada en nube.
- **RN-016:** Si el reemplazo es aceptado por el nodo local, este debe registrar localmente la nueva asociación y una orden de revocación en la misma transacción; la nube procesa el evento después.
- **RN-017:** Si el nuevo dispositivo no puede contactar ni al nodo local ni a la nube, no existe autoridad común para validar el código y revocar inmediatamente al anterior. Ese flujo y su estado deben definirse antes de implementación.
- **RN-018:** Cuando dos transferencias incompatibles del mismo secreto se registren sin una autoridad común, no se aplica “última escritura gana” sin revisión. Se detecta conflicto, se conserva la operación auditada y un operador autorizado resuelve la plaza.
- **RN-019:** Hasta que una revocación llegue a una autoridad que el dispositivo anterior consulte, puede existir una ventana de autorización simultánea. El sistema debe comunicar esta limitación y se debe fijar el tiempo máximo aceptable.
- **RN-020:** Ningún comando operativo se confirma al usuario si no fue persistido por una autoridad local o cloud definida para ese comando.

## Sincronización

- **RN-021:** Cada operación cloud sincronizable lleva `operationId` global idempotente, tenant, nodo/dispositivo origen, entidad, versión, hora y tipo.
- **RN-022:** La outbox local se confirma junto al cambio local; no se borra hasta ACK explícito del backend cloud.
- **RN-023:** La API cloud registra la operación recibida de forma idempotente y valida tenant, autorización de dispositivo y formato antes de ACK.
- **RN-024:** Los pagos y ventas confirmados son movimientos inmutables; correcciones se representan con operaciones compensatorias autorizadas.
- **RN-025:** Productos/configuraciones usan versiones; pedidos conservan secuencia válida de eventos; inventario sincroniza movimientos y no saldos calculados.
- **RN-026:** Los conflictos no resueltos se dejan visibles y no bloquean la operación local.
- **RN-027:** El alcance aprobado excluye datos personales de clientes y credenciales; los detalles de retención, consulta y campos finales se documentan y validan antes de producción.

## Apariencia y persistencia

- **RN-028:** La configuración de apariencia es común a todo el restaurante como decisión inicial del usuario.
- **RN-029:** Las opciones visuales existentes y sus valores se conservan; una migración no restablece el tema.
- **RN-030:** Las ediciones locales sin conexión se guardan localmente y se sincronizan con versión; no reemplazan silenciosamente cambios más recientes de otro dispositivo.
- **RN-031:** La migración de SQLite y MariaDB se versiona y cuenta con respaldo/restauración probados.

## Acceso operativo

- **RN-032:** Eliminar el gate global de activación actual no elimina login, sesiones de terminal, permisos por rol, controles de backend ni auditoría.
- **RN-033:** El PIN nunca se devuelve a clientes ni se usa como código de autorización de APK.
- **RN-034:** El dispositivo autorizado identifica tenant y plaza, pero no asigna rol. Las opciones de negocio dependen del usuario autenticado y de los permisos calculados en backend.
- **RN-035:** El proveedor provisiona una cuenta administradora inicial por tenant; el administrador gestiona los usuarios y roles de sus empleados. No se reutiliza una cuenta administrativa global entre restaurantes.
- **RN-036:** Los importes se persisten como pesos enteros COP. Las tasas se calculan con aritmética decimal exacta; cada componente monetario se redondea una sola vez al peso más cercano, con mitad hacia arriba, y el total es la suma de los componentes redondeados. No usar `float`/`REAL` como fuente de verdad monetaria.
- **RN-037:** Caja puede registrar pagos parciales y mixtos únicamente cuando el pedido está servido y es cobrable. Cada medio genera un registro idempotente; la suma aplicada no puede superar el saldo pendiente. El pedido permanece `served` y `partially_paid` hasta saldo cero; solo entonces pasa a `paid/closed`.
- **RN-038:** Un pago/reembolso no se borra ni modifica. Reversos y devoluciones requieren permiso administrativo, motivo, referencia al pago original y movimiento compensatorio auditado. No reabrir pedidos automáticamente; cualquier reapertura requiere una operación explícita autorizada.
- **RN-039:** El alcance cloud aprobado incluye datos de tenant/contrato/dispositivos, configuración y catálogo, eventos y snapshots de pedidos/líneas, pagos, cierres y movimientos de caja, y movimientos de inventario cuando ese módulo esté implementado. Los empleados se identifican con IDs seudonimizados por tenant; no se sincronizan datos personales de clientes ni nombres/correos de empleados, notas libres, PIN, hashes de credenciales, sesiones, tokens, secretos de dispositivos ni datos completos de tarjetas.
- **RN-040:** Los comandos se sincronizan desde el nodo después de persistirse localmente. Los borradores de navegador no se sincronizan como ventas confirmadas. Antes de producción deben validarse la retención de backups, la autorización técnica de reportes y los campos finales de cada payload.
- **RN-041:** Retener detalle financiero cloud durante 10 años desde el cierre/registro financiero y logs operativos/de seguridad durante 12 meses. Al vencer el plazo, borrar o anonimizar el detalle y conservar únicamente agregados no reidentificables cuando sea posible. Este objetivo debe validarse con contador/asesor local antes de producción; backups deben respetar una ventana de purga definida.
- **RN-042:** Reportes cloud con permisos por rol y sucursal: administrador del tenant ve todo su tenant; contador tiene lectura financiera; gerente ve su sucursal; caja ve sus funciones de caja; cocina/sala no ven reportes financieros. El proveedor no tiene acceso rutinario; soporte excepcional requiere autorización temporal del cliente y auditoría.
- **RN-043:** La cuenta administradora se recupera con correo verificado y código de recuperación de un solo uso, emitido al configurar la cuenta y almacenado solo como hash. Si ambos factores se pierden, soporte verifica la propiedad del negocio y emite un enlace de un uso, temporal y auditado. El proceso no bloquea el login offline de empleados.
- **RN-044:** Nunca se recupera ni reenvía un secreto de plaza existente. Un administrador autenticado puede rotarlo; el secreto anterior deja de servir para nuevas vinculaciones y la instalación activa conserva su credencial hasta que una transferencia aprobada la revoque. La rotación genera alerta y auditoría; sin autoridad local o cloud queda pendiente.
- **RN-045:** Para conciliar importes históricos, pedidos cerrados y pagados se preservan intactos y en solo lectura. Pedidos no terminales se migran a COP entero en una copia de prueba, conservando valores fuente y diferencias en un reporte/auditoría; filas inconsistentes se ponen en revisión manual. No se activa la migración si hay diferencias sin resolver.
- **RN-046:** La primera entrega registra efectivo, tarjeta procesada en datáfono externo y transferencia bancaria. Para tarjeta/transferencia sin integración, el cajero confirma manualmente la recepción; el sistema los etiqueta como registro manual, no como confirmación del proveedor. Cada medio es un tender separado y puede combinarse con otros.
- **RN-047:** No se hace backfill cloud de pedidos cerrados anteriores al corte. Esos pedidos permanecen consultables localmente; reportes cloud empiezan desde la fecha de corte acordada.
- **RN-048:** La migración local se versiona y se prueba sobre copias/fixtures. No se aplica a una base real hasta validar una copia representativa, revisar diferencias y contar con respaldo restaurable. La validación de Hostinger es requisito para despliegue cloud, no para el trabajo local SQLite.
