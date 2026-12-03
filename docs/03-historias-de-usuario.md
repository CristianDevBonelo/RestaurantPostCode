# Fase 1 - Historias de usuario

Estado: borrador para revisión. El alcance se limita a convertir el requerimiento actual en flujos trazables; no implica que estas funciones ya existan.

## Autorización de dispositivos

- **HU-001 - Emitir plazas de dispositivo:** Como operador de plataforma, quiero registrar un cliente y entregar `N` secretos reutilizables según contrato, para limitar el total de dispositivos autorizados. Criterios: cada secreto representa una plaza individual; se asignan tantos como permita el contrato; los secretos no se incrustan en la app.
- **HU-002 - Autorizar una instalación:** Como administrador del restaurante, quiero introducir un secreto durante la bienvenida animada inicial, para vincular este dispositivo a una plaza sin sustituir el login del personal. Criterios: el tenant debe coincidir; los errores de secreto son explícitos; el PIN del empleado sigue requerido para acciones operativas.
- **HU-003 - Reemplazar dispositivo:** Como administrador, quiero introducir el mismo secreto en un dispositivo nuevo, para transferir la plaza y revocar el dispositivo anterior en la autoridad disponible. Criterios: una sola asociación activa confirmada por secreto; una revocación cloud puede quedar pendiente offline; el reemplazo queda auditado.
- **HU-004 - Consultar dispositivos autorizados:** Como administrador autorizado, quiero consultar las plazas contratadas y su último contacto, para reconocer dispositivos vigentes, reemplazados o pendientes de sincronizar. Criterios: mostrar estado, fechas y sincronización, nunca revelar el secreto guardado.
- **HU-005 - Recuperar una instalación:** Como administrador, quiero volver a vincular un dispositivo reinstalado con el secreto de su plaza, para transferir la autorización sin aumentar el límite contractual.

## Operación local y sincronización

- **HU-006 - Trabajar durante caída de Internet:** Como mesero/cajero/cocina, quiero seguir operando contra el nodo local, para no detener el restaurante por pérdida de WAN. Criterios: los cambios aceptados se persisten localmente; la UI muestra nube desconectada; pedidos/pagos no se reportan sincronizados sin ACK.
- **HU-007 - Sincronizar cambios pendientes:** Como administrador, quiero que la operación local reintente sincronización cuando regrese Internet, para centralizar reportes sin bloquear la operación. Criterios: operaciones idempotentes, ACK verificable, cola durable y estados de error visibles.
- **HU-008 - Resolver operación repetida:** Como cajero/mesero, quiero que un reintento no duplique una venta, pago o pedido, para mantener totales correctos tras perder una respuesta de red.
- **HU-009 - Ver conectividad real:** Como usuario operativo, quiero distinguir conexión al nodo local, a Internet y estado de nube, para saber dónde está guardado cada cambio.
- **HU-010 - Recuperar cliente desconectado del nodo:** Como usuario de una tablet sin acceso al servidor local, quiero saber qué datos y acciones siguen disponibles, sin que una operación pendiente parezca confirmada. Aprobado: lectura cacheada y borradores permitidos; comandos que requieren estado compartido no se confirman hasta que el nodo los acepte.

## Operación funcional

- **HU-011 - Administrar mesas y pedidos:** Como mesero, quiero abrir una mesa y registrar sus productos, para iniciar el flujo operativo del restaurante.
- **HU-012 - Preparar comandas:** Como cocina, quiero recibir y avanzar los pedidos permitidos, para coordinar producción con sala.
- **HU-013 - Cobrar cuentas:** Como cajero, quiero consultar cuentas elegibles y registrar pagos autorizados de forma transaccional, para cerrar ventas con trazabilidad.
- **HU-014 - Configurar personal:** Como administrador del restaurante, quiero gestionar usuarios y roles locales, para controlar qué operaciones puede ejecutar cada empleado sin depender de la autorización del APK.

## Apariencia y datos cloud

- **HU-015 - Conservar apariencia:** Como administrador, quiero mantener y editar un tema común al restaurante, para que todos los roles de la app tengan una experiencia coherente y no se pierdan preferencias al migrar.
- **HU-016 - Consultar ventas cloud:** Como administrador autorizado, quiero consultar las ventas y datos sincronizados de mi tenant, para tener información central aunque el nodo local opere offline.
- **HU-017 - Aislar clientes:** Como operador de plataforma, quiero que cada consulta y operación de API quede aislada por tenant, para impedir que un cliente vea o cambie información de otro.
- **HU-018 - Administrar reemplazos offline:** Como operador, quiero revisar altas/reemplazos que se hicieron sin Internet y sus conflictos, para resolverlos cuando los nodos sincronizan.

## Provisionamiento de administrador y acceso por rol

- **HU-019 - Recibir cuenta administradora inicial:** Como cliente, quiero recibir acceso seguro a una cuenta administradora provisionada por el proveedor, para configurar el restaurante sin usar una cuenta global compartida. Criterios: credencial inicial protegida y ligada al tenant; el flujo de recuperación queda definido.
- **HU-020 - Gestionar empleados:** Como administrador, quiero crear usuarios y asignar roles, para que cada empleado vea solo las opciones autorizadas.
- **HU-021 - Ver módulos de mi rol:** Como empleado, quiero iniciar sesión y ver automáticamente las opciones autorizadas para mi rol, para usar una sola app sin cambiar de APK.

## Decisiones aún abiertas

1. Validar en Hostinger el runtime/API cloud y el mecanismo de ejecución de sincronización.
2. Implementar y probar retención, purga de backups y autorización de reportes cloud.
3. Implementar y probar recuperación/rotación de cuenta y secretos con notificaciones y auditoría.
4. Probar la migración con una copia representativa del restaurante; la base actual solo contiene registros de arranque.
5. Definir fecha de corte y payloads finales de sincronización antes de activar la API cloud.
