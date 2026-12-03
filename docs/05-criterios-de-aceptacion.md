# Fase 1 - Criterios de aceptación y trazabilidad

Estado: casos definidos para revisión; ninguno se marca como ejecutado por el solo hecho de estar escrito. La implementación de pruebas se planifica en fases posteriores.

| ID | Requisito | Caso / resultado esperado | Estado |
| --- | --- | --- | --- |
| CA-001 | RF-001, RF-002 | Crear un tenant con el límite total `N` del contrato; comprobar que las plazas se comparten entre todos los roles de la app única. | Pendiente |
| CA-002 | RF-003, RF-008 | Emitir un secreto por plaza; listar plazas sin exponer secretos guardados; verificar que cada secreto representa un dispositivo total, no un rol/app. | Pendiente |
| CA-003 | RF-004, RF-009 | Autorizar con secreto válido; rechazar secreto inválido, suspendido o de otro tenant sin sustituir el dispositivo activo. | Pendiente |
| CA-004 | RF-006, RN-010 | Ingresar el mismo secreto en equipo nuevo; confirmar transferencia, revocación del anterior en la autoridad alcanzable y una asociación activa confirmada por plaza. | Pendiente |
| CA-005 | RF-007, RF-026, RF-031 | Autorizar dispositivo e iniciar sesión con usuario/PIN; verificar que la UI cambia por rol y que el backend aplica permisos. | Pendiente |
| CA-006 | RF-010 | Inspeccionar el APK único y comprobar que no contiene secretos de cliente ni claves privadas. | Pendiente |
| CA-007 | RF-011, RF-012 | Desconectar WAN manteniendo LAN; crear pedido y avanzar cocina desde clientes autorizados con persistencia SQLite local. | Pendiente |
| CA-008 | RF-013, RNF-017 | Con WAN caída, mostrar cambios locales aceptados y sincronización pendiente sin indicar que la nube confirmó. | Pendiente |
| CA-009 | RF-014, RF-015 | Desconectar el cliente del servidor; intentar cada acción definida; los comandos no admitidos no aparecen como confirmados. | Pendiente |
| CA-010 | RF-016, RN-016 | Registrar reemplazo offline con nodo local disponible; la nueva asociación y la orden de revocación quedan persistidas en una transacción. | Pendiente |
| CA-011 | RF-016, RN-017 | Intentar reemplazo sin acceso a nube ni nodo local; verificar el resultado y advertencia según política aprobada. | Pendiente |
| CA-012 | RN-018, RN-019 | Simular dos transferencias de la misma plaza sin autoridad común; detectar conflicto, preservar auditoría y no afirmar exclusividad inmediata. | Pendiente |
| CA-013 | RF-017, RF-020 | Reenviar una operación cuya respuesta se perdió; recibir el mismo resultado sin crear pedido/pago duplicado. | Pendiente |
| CA-014 | RF-018, RF-021 | Reiniciar nodo con operaciones pendientes; conservar outbox hasta ACK cloud válido. | Pendiente |
| CA-015 | RF-019, RF-023, RN-002 | Solicitar datos de otro tenant o usar un `tenantId` ajeno; API rechaza sin filtrar datos. | Pendiente |
| CA-016 | RF-022, RN-027 | Sincronizar entidades autorizadas; verificar campos, retención y permisos definidos para cada tenant. | Pendiente |
| CA-017 | RF-024, RN-024 | Enviar una versión cloud antigua de un pedido/pago; no revierte ni duplica la operación local confirmada. | Pendiente |
| CA-018 | RF-025, RN-032 | Instalar o migrar una BD existente sin gate de activación global; login, permisos y sesión siguen funcionando. | Pendiente |
| CA-019 | RF-027, RF-029, RN-028 | Migrar el tema guardado; conservar colores, modo y tokens comunes a todos los roles del restaurante, incluso con nube offline. | Pendiente |
| CA-020 | RF-028, RN-030 | Editar tema offline y sincronizarlo después; no perder el borrador ni sobrescribir una versión posterior sin regla. | Pendiente |
| CA-021 | RNF-004, RNF-005 | Revisar almacenamiento de PIN y autorización backend; ningún PIN ni código aparece en logs o respuesta cliente. | Pendiente |
| CA-022 | RNF-013, RNF-014 | Restaurar respaldo y aplicar migraciones versionadas en una copia de datos; verificar conteos e integridad. | Pendiente |
| CA-023 | RNF-020, RNF-021 | Desplegar endpoint de prueba en el plan Hostinger confirmado; verificar HTTPS, límites, reinicio de proceso y acceso MariaDB protegido. | Pendiente |
| CA-024 | RNF-028, RNF-030 | Verificar mensajes offline/sync con lector de pantalla y que el estado no se comunique solo mediante color. | Pendiente |
| CA-025 | RF-004, RNF-026 | Abrir la app instalada; mostrar bienvenida animada y autorización integrada sin demoras innecesarias; con movimiento reducido, no reproducir animación intensa. | Pendiente |
| CA-026 | RF-030, RF-031, RN-035 | Iniciar sesión con administrador provisionado, crear empleado/rol y comprobar que la misma app presenta módulos según el usuario autenticado. | Pendiente |
| CA-027 | RN-036 | Probar importes exactos, componentes fraccionarios y empate de medio peso; persistir COP entero, aplicar mitad hacia arriba una sola vez por componente y verificar que el total coincide con la suma redondeada. | Pendiente |
| CA-028 | RN-037 | Registrar un pago parcial y luego un pago mixto; el saldo y estados deben ser correctos, el total aplicado no puede exceder la deuda y un reintento idempotente no duplica el tender. | Pendiente |
| CA-029 | RN-038 | Revertir/devolver un pago con usuario no autorizado y autorizado; rechazar el primero y, para el segundo, conservar el original y crear un movimiento compensatorio con motivo y referencia, sin reapertura automática del pedido. | Pendiente |
| CA-030 | RN-039, RN-040 | Inspeccionar payload cloud: incluye los datos operativos aprobados y actor seudonimizado; excluye PII de clientes/empleados, notas libres, credenciales, tokens, secretos y datos completos de tarjetas; borradores no aparecen como ventas confirmadas. | Pendiente |
| CA-031 | RN-041 | Simular vencimiento de detalle financiero y logs; purgar/anonimizar según sus plazos, preservar solo agregados no reidentificables y verificar que copias de respaldo cumplan la ventana de purga. | Pendiente |
| CA-032 | RN-042 | Probar reportes con admin, contador, gerente de sucursal, caja, sala/cocina y soporte; limitar por rol/tenant/sucursal, denegar acceso rutinario al proveedor y auditar soporte temporal autorizado. | Pendiente |
| CA-033 | RN-043 | Recuperar cuenta con correo verificado y código de un uso; rechazar reutilización, notificar/auditar y validar el flujo alternativo con soporte sin bloquear sesiones locales de empleados. | Pendiente |
| CA-034 | RN-044 | Rotar secreto de plaza; comprobar que el anterior no autorice alta nueva, la instalación activa siga operando, una transferencia posterior requiera aprobación y la rotación pendiente offline no se anuncie como completada en cloud. | Pendiente |
| CA-035 | RN-045 | En copia de base, preservar cerrados/pagados sin cambios; migrar pedidos no terminales, comparar componentes y total, generar deltas y detener el cutover si quedan diferencias sin resolver. | Parcial: el preflight encontró 5 pedidos no terminales de arranque y ninguno cerrado/pagado; falta una muestra histórica representativa. |

## Regla de aceptación

Un caso pasa únicamente tras ejecutar pasos reproducibles en el entorno acordado y registrar evidencia. La compilación de frontend por sí sola no prueba seguridad, sincronización, persistencia, aislamiento multiempresa ni recuperación offline.

## Validaciones pendientes antes de producción

1. Probar en Hostinger el runtime/API cloud y el mecanismo de ejecución de sincronización.
2. Validar con contador/asesor local la retención financiera objetivo y probar purga de backups.
3. Implementar los permisos cloud por rol/sucursal y el proceso de soporte temporal auditado.
4. Definir fecha de corte y payloads finales antes de activar la sincronización cloud; los pedidos anteriores no se cargan.
5. Probar recuperación/rotación con enlaces/códigos de un uso, límites de intentos y auditoría.
6. Ejecutar CA-035 con una copia representativa y aprobar el reporte de diferencias antes de migrar datos reales.
