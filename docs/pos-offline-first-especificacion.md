# Especificación Funcional y Técnica

## Sistema POS Offline First para Restaurantes

## 1. Propósito

Este documento define el funcionamiento funcional y técnico de un sistema POS para restaurantes con enfoque offline first. El sistema debe operar íntegramente en infraestructura local, incluso ante pérdida de conectividad a Internet, reinicio del equipo, cierre de la aplicación o reinicio del servidor local. La conexión a Internet se considera opcional y únicamente habilita procesos de sincronización con servicios externos o nube.

## 2. Objetivos del negocio

1. Optimizar la atención al cliente en salón, caja y domicilios.
2. Reducir errores de captura, preparación y entrega de pedidos.
3. Controlar inventario en tiempo real a partir de ventas y movimientos manuales.
4. Automatizar facturación y recaudo.
5. Administrar pedidos de mesa, mostrador y domicilio.
6. Generar reportes operativos y administrativos.
7. Mantener trazabilidad completa de transacciones y cambios.
8. Garantizar continuidad operativa sin dependencia de Internet.

## 3. Alcance funcional

El sistema cubre los módulos de autenticación, usuarios, roles, configuración, mesas, clientes, productos, categorías, pedidos, cocina, caja, facturación, pagos, inventario, recetas, domicilios, reportes, auditoría, sincronización y respaldos.

## 4. Principios operativos

1. Toda operación transaccional se ejecuta primero en base de datos local SQLite.
2. Ningún flujo operativo crítico depende de Internet.
3. La sincronización nunca bloquea ventas, impresión, cocina o pagos.
4. Cada cambio relevante genera un evento auditable.
5. Todas las entidades operativas usan soft delete y sellos de tiempo.
6. Las operaciones deben ser idempotentes cuando participen en sincronización.
7. El sistema debe poder reconstruir estado luego de reinicio usando persistencia local.

## 5. Actores y responsabilidades

### 5.1 SUPER_ADMIN

Responsabilidades:

1. Activación y licenciamiento.
2. Soporte técnico avanzado.
3. Parametrización global multi-restaurante.
4. Diagnóstico de sincronización y respaldos.

### 5.2 ADMINISTRADOR

Responsabilidades:

1. Configurar datos del restaurante.
2. Crear productos, categorías, recetas y precios.
3. Administrar inventario.
4. Gestionar usuarios y roles locales.
5. Revisar reportes y auditoría.
6. Programar respaldos y revisar sincronización.

### 5.3 MESERO

Responsabilidades:

1. Abrir mesas.
2. Crear y modificar pedidos.
3. Consultar estado de cocina.
4. Solicitar cuenta, dividir cuenta o transferir mesa.

### 5.4 COCINA

Responsabilidades:

1. Recibir comandas automáticamente.
2. Cambiar estado de preparación.
3. Notificar platos listos.
4. Reportar incidencias de preparación.

### 5.5 CAJERO

Responsabilidades:

1. Facturar pedidos.
2. Registrar pagos.
3. Realizar cierres de caja.
4. Reimprimir o anular facturas según permisos.

### 5.6 DOMICILIARIO

Responsabilidades:

1. Recibir pedidos asignados.
2. Actualizar estado de entrega.
3. Confirmar entrega o novedad.

## 6. Arquitectura funcional

### 6.1 Capas funcionales

1. Capa de presentación: captura operaciones del usuario y muestra estados operativos.
2. Capa de aplicación: coordina casos de uso, validaciones y permisos.
3. Capa de dominio: aplica reglas de negocio, estados, transiciones y cálculos.
4. Capa de persistencia local: almacena entidades, eventos, auditoría, colas y respaldos en SQLite.
5. Capa de integración local: impresión, dispositivos, colas internas, detección de red.
6. Capa de sincronización: exporta e importa cambios incrementalmente hacia la nube o nodo central.

### 6.2 Subdominios

1. Gestión comercial: mesas, pedidos, pagos, facturación, caja.
2. Gestión operativa: cocina, domicilios, turnos, estados.
3. Gestión maestra: productos, categorías, clientes, usuarios, configuración.
4. Gestión de abastecimiento: recetas, inventario, kardex, ajustes.
5. Control y gobierno: auditoría, respaldos, sincronización, licenciamiento.

### 6.3 Estilo operativo offline first

1. Escritura local inmediata.
2. Confirmación local de transacción.
3. Emisión de evento de dominio.
4. Encolamiento opcional para sincronización.
5. Reintento asíncrono cuando exista conectividad.

## 7. Estructura de módulos

### 7.1 AUTENTICACIÓN

Funciones:

1. Inicio de sesión local.
2. Validación de credenciales con hash local.
3. Control de sesión por terminal.
4. Recuperación controlada por administrador.

### 7.2 USUARIOS

Funciones:

1. Crear usuario.
2. Editar usuario.
3. Activar o desactivar usuario.
4. Asignar rol.
5. Configurar PIN operativo para acciones rápidas.

### 7.3 ROLES

Funciones:

1. Definir permisos por módulo y acción.
2. Restringir anulaciones, descuentos y cierres.
3. Asignar permisos por sucursal o restaurante.

### 7.4 CONFIGURACIÓN

Funciones:

1. Mantener un único registro de configuración por restaurante.
2. Parametrizar impuestos, impresoras, moneda y datos legales.
3. Definir correlativos, políticas de propina y comportamiento de inventario.

### 7.5 MESAS

Funciones:

1. Crear, editar y agrupar mesas.
2. Reservar, abrir, transferir y cerrar mesas.
3. Registrar sesión activa de servicio.

### 7.6 CLIENTES

Funciones:

1. Registrar cliente.
2. Consultar historial de consumo.
3. Asociar cliente a pedido o domicilio.

### 7.7 PRODUCTOS Y CATEGORÍAS

Funciones:

1. Crear productos vendibles, insumos y combos.
2. Asociar categorías, impuestos, precios y receta.
3. Desactivar productos sin perder histórico.

### 7.8 PEDIDOS

Funciones:

1. Crear pedido por mesa, mostrador o domicilio.
2. Agregar líneas y observaciones.
3. Recalcular totales e impuestos.
4. Enviar comanda a cocina.
5. Gestionar división de cuenta, cancelaciones parciales y reimpresión.

### 7.9 COCINA

Funciones:

1. Recibir tickets pendientes.
2. Agrupar por estación o tipo de preparación.
3. Cambiar estados y notificar salida.

### 7.10 CAJA

Funciones:

1. Apertura de caja.
2. Registro de ingresos y egresos.
3. Arqueo y cierre de caja.
4. Relación con pagos y facturas.

### 7.11 FACTURACIÓN

Funciones:

1. Generar factura a partir de pedido.
2. Gestionar numeración local.
3. Reimprimir y anular con motivo.

### 7.12 PAGOS

Funciones:

1. Registrar pagos simples o mixtos.
2. Calcular cambio.
3. Dividir pago por cliente o por línea.

### 7.13 INVENTARIO

Funciones:

1. Entradas, salidas, ajustes, pérdidas y conteos.
2. Descuento automático por receta.
3. Kardex permanente por insumo.

### 7.14 RECETAS

Funciones:

1. Definir insumos y cantidades por producto.
2. Controlar versiones de receta.
3. Aplicar descuento al confirmar venta o al marcar producción según política.

### 7.15 DOMICILIOS

Funciones:

1. Registrar orden de entrega.
2. Asignar cliente, dirección y domiciliario.
3. Monitorear estado y evidencia de entrega.

### 7.16 REPORTES

Funciones:

1. Ventas por período.
2. Productos más y menos vendidos.
3. Ventas por usuario.
4. Movimientos de caja.
5. Inventario, kardex, domicilios y rentabilidad.

### 7.17 AUDITORÍA

Funciones:

1. Registrar cambios funcionales y administrativos.
2. Consultar trazabilidad por entidad, fecha y usuario.
3. Sustentar anulaciones y correcciones.

### 7.18 SINCRONIZACIÓN

Funciones:

1. Detectar conectividad.
2. Exportar cambios pendientes.
3. Importar catálogos y maestros.
4. Resolver conflictos por política predefinida.

### 7.19 RESPALDOS

Funciones:

1. Generar respaldo manual.
2. Programar respaldo automático.
3. Restaurar respaldo completo o controlado.

## 8. Modelo de dominio

### 8.1 Entidades principales

1. Restaurante.
2. ConfiguracionRestaurante.
3. Usuario.
4. Rol.
5. Permiso.
6. SesionUsuario.
7. Mesa.
8. GrupoMesa.
9. SesionMesa.
10. Cliente.
11. CategoriaProducto.
12. Producto.
13. PrecioProducto.
14. Impuesto.
15. Receta.
16. RecetaDetalle.
17. InventarioItem.
18. InventarioMovimiento.
19. KardexMovimiento.
20. Pedido.
21. PedidoLinea.
22. PedidoLineaEstado.
23. ObservacionPedido.
24. Comanda.
25. ComandaLinea.
26. Factura.
27. FacturaLinea.
28. Pago.
29. PagoDetalle.
30. Caja.
31. CajaMovimiento.
32. Domicilio.
33. DomicilioEstado.
34. AsignacionDomiciliario.
35. AuditoriaRegistro.
36. EventoDominio.
37. SyncQueue.
38. SyncCheckpoint.
39. BackupRegistro.
40. Licencia.

### 8.2 Agregados sugeridos

1. Agregado Pedido: Pedido, PedidoLinea, ObservacionPedido, Comanda, Pago provisional.
2. Agregado Mesa: Mesa, SesionMesa.
3. Agregado Inventario: InventarioItem, InventarioMovimiento, KardexMovimiento.
4. Agregado Facturacion: Factura, FacturaLinea, Pago, PagoDetalle.
5. Agregado Domicilio: Domicilio, AsignacionDomiciliario, DomicilioEstado.
6. Agregado Seguridad: Usuario, Rol, Permiso, SesionUsuario.

### 8.3 Relaciones de dominio

1. Un restaurante tiene una configuración activa.
2. Un usuario pertenece a un restaurante y tiene uno o varios roles.
3. Una mesa puede tener muchas sesiones históricas, pero solo una activa.
4. Un pedido pertenece a una sesión de mesa o a un domicilio.
5. Un pedido tiene una o varias líneas.
6. Un producto puede tener una receta activa.
7. Una venta genera movimientos de inventario cuando el producto tiene receta.
8. Un pedido facturado genera una factura.
9. Una factura tiene uno o varios pagos.
10. Un domicilio puede asociarse a un cliente y a un domiciliario.
11. Toda entidad operativa genera registros de auditoría y eventos de sincronización.

## 9. Relaciones de base de datos

### 9.1 Convenciones generales

Todas las tablas deben incluir:

1. id.
2. uuid.
3. restaurant_id.
4. created_at.
5. updated_at.
6. deleted_at.
7. version.
8. sync_status.
9. sync_updated_at.

### 9.2 Relaciones clave

1. restaurantes 1:1 configuraciones_restaurante.
2. restaurantes 1:N usuarios.
3. roles N:M usuarios mediante usuario_roles.
4. roles N:M permisos mediante rol_permisos.
5. grupos_mesa 1:N mesas.
6. mesas 1:N sesiones_mesa.
7. sesiones_mesa 1:N pedidos.
8. clientes 1:N pedidos.
9. clientes 1:N domicilios.
10. categorias 1:N productos.
11. productos 1:N precios_producto.
12. productos 1:0..1 recetas.
13. recetas 1:N receta_detalles.
14. inventario_items 1:N inventario_movimientos.
15. pedidos 1:N pedido_lineas.
16. pedidos 1:N comandas.
17. comandas 1:N comanda_lineas.
18. pedidos 1:0..1 facturas.
19. facturas 1:N factura_lineas.
20. facturas 1:N pagos.
21. pagos 1:N pago_detalles.
22. cajas 1:N caja_movimientos.
23. domicilios N:1 usuarios como domiciliario.
24. auditoria_registros N:1 usuarios.
25. sync_queue N:1 evento_dominio.

### 9.3 Tablas de soporte crítico

1. secuencias_documento para consecutivos offline.
2. locks_logicos para evitar doble edición simultánea en terminales locales.
3. parametros_sistema para flags operativos.
4. outbox_eventos para sincronización confiable.
5. inbox_sync para deduplicación de mensajes entrantes.

## 10. Reglas de negocio numeradas

### 10.1 Reglas generales

RN-001. Todo registro operativo debe persistirse localmente antes de notificar éxito al usuario.

RN-002. Internet no es prerrequisito para autenticación, ventas, cocina, pagos ni impresión.

RN-003. Todas las entidades transaccionales deben implementar soft delete mediante deleted_at.

RN-004. Ninguna anulación elimina trazabilidad histórica.

RN-005. Todo cambio sobre entidades maestras o transaccionales debe generar auditoría.

RN-006. Todo evento sincronizable debe registrarse en cola local de salida.

RN-007. Las operaciones locales tienen prioridad sobre cualquier error de sincronización.

### 10.2 Configuración

RN-008. Solo puede existir una configuración activa por restaurante.

RN-009. El cambio de impuestos no afecta facturas ya emitidas.

RN-010. Los consecutivos de facturación deben mantenerse localmente aun sin Internet.

### 10.3 Mesas

RN-011. Una mesa solo puede tener una sesión activa.

RN-012. Una mesa ocupada no puede abrirse nuevamente.

RN-013. Una mesa cerrada no admite nuevos pedidos.

RN-014. Una mesa en estado facturando no puede transferirse sin autorización.

RN-015. La unión temporal de mesas conserva trazabilidad de las mesas origen.

### 10.4 Pedidos

RN-016. Todo pedido debe asociarse a una mesa, mostrador o domicilio.

RN-017. Todo pedido debe contener al menos una línea activa.

RN-018. No se puede facturar un pedido cancelado.

RN-019. La eliminación de líneas solo es válida antes de facturación y debe quedar auditada.

RN-020. Toda modificación posterior al envío a cocina debe generar una nueva comanda diferencial.

RN-021. Un pedido puede dividirse en múltiples cuentas conservando vínculo al pedido origen.

RN-022. El estado del pedido se calcula por consolidación de estados de líneas y facturación.

### 10.5 Cocina

RN-023. Toda línea enviada a cocina debe generar comanda.

RN-024. Al marcar una línea o pedido como listo debe notificarse al mesero responsable.

RN-025. Cocina no puede modificar precios, descuentos ni métodos de pago.

### 10.6 Facturación y pagos

RN-026. No puede existir factura sin pedido asociado.

RN-027. Toda factura debe tener consecutivo único por prefijo y restaurante.

RN-028. Una factura anulada conserva datos originales, motivo y usuario responsable.

RN-029. El total pagado debe ser igual o superior al total factura, salvo cuentas por cobrar habilitadas.

RN-030. En pagos mixtos, la suma de los componentes debe igualar el valor pagado.

RN-031. El cálculo de cambio solo aplica a pagos con componente en efectivo.

### 10.7 Caja

RN-032. No se pueden registrar cobros sin caja abierta.

RN-033. Todo movimiento de caja debe indicar tipo, concepto, monto y usuario.

RN-034. Un cierre de caja requiere conciliación entre ventas, pagos y movimientos manuales.

### 10.8 Inventario y recetas

RN-035. No se permiten inventarios negativos.

RN-036. Toda entrada, salida, pérdida o ajuste genera movimiento y kardex.

RN-037. Si un producto tiene receta activa, la venta debe descontar sus ingredientes.

RN-038. El descuento de inventario debe ser transaccional con la confirmación de venta.

RN-039. Si un insumo no tiene existencia suficiente, el sistema debe bloquear la venta o marcar excepción según configuración.

### 10.9 Domicilios

RN-040. Todo domicilio debe tener dirección y teléfono de contacto.

RN-041. Un domicilio puede asignarse a un único domiciliario activo a la vez.

RN-042. La entrega debe registrar fecha, hora y usuario que confirma.

### 10.10 Sincronización y respaldos

RN-043. La sincronización debe ser incremental por marcas de cambio o secuencias.

RN-044. Todo mensaje sincronizado debe ser idempotente.

RN-045. Los conflictos de catálogo se resuelven por versión más reciente o política por entidad.

RN-046. Las ventas confirmadas localmente nunca se revierten automáticamente por conflicto de nube.

RN-047. Debe existir respaldo automático programable y respaldo manual bajo demanda.

RN-048. La restauración debe dejar evidencia en auditoría y generar nuevo punto de sincronización.

## 11. Casos de uso completos

### UC-01 Iniciar sesión local

Actores: SUPER_ADMIN, ADMINISTRADOR, MESERO, COCINA, CAJERO, DOMICILIARIO.

Precondiciones:

1. Usuario activo.
2. Credenciales registradas localmente.

Flujo principal:

1. El usuario ingresa credenciales o PIN.
2. El sistema valida hash local y estado del usuario.
3. El sistema crea sesión local.
4. El sistema carga permisos y contexto operativo.

Postcondiciones:

1. Sesión activa registrada.
2. Auditoría de acceso generada.

Excepciones:

1. Credenciales inválidas.
2. Usuario bloqueado.

### UC-02 Configurar restaurante

Actor: ADMINISTRADOR.

Precondiciones:

1. Usuario con permiso de configuración.

Flujo principal:

1. Registrar o editar datos fiscales y operativos.
2. Configurar moneda, impuestos, impresoras y parámetros.
3. Guardar configuración.
4. El sistema actualiza el único registro activo.

Postcondiciones:

1. Configuración persistida.
2. Auditoría registrada.

Excepciones:

1. Duplicidad de configuración.
2. Datos obligatorios incompletos.

### UC-03 Crear mesa

Actor: ADMINISTRADOR.

Flujo principal:

1. Registrar identificador, capacidad y grupo.
2. Guardar mesa.
3. El sistema deja la mesa en estado libre.

### UC-04 Abrir mesa

Actor: MESERO.

Precondiciones:

1. Mesa en estado libre o reservada.

Flujo principal:

1. Seleccionar mesa.
2. Registrar cantidad de comensales y observaciones opcionales.
3. El sistema crea sesión de mesa.
4. El sistema cambia estado a ocupada.

Postcondiciones:

1. Sesión activa creada.

Excepciones:

1. Mesa ya ocupada.
2. Mesa fuera de servicio.

### UC-05 Crear pedido de mesa

Actor: MESERO.

Precondiciones:

1. Sesión de mesa activa.
2. Productos disponibles.

Flujo principal:

1. Seleccionar mesa activa.
2. Agregar productos, cantidades y observaciones.
3. Calcular impuestos y total.
4. Guardar pedido local.
5. Marcar pedido como pendiente.

Postcondiciones:

1. Pedido creado y auditado.

Excepciones:

1. Pedido sin líneas.
2. Producto inactivo.
3. Restricción de inventario.

### UC-06 Enviar pedido a cocina

Actor: MESERO.

Flujo principal:

1. Confirmar envío de líneas pendientes.
2. El sistema genera comanda y comanda líneas.
3. El sistema cambia estado del pedido o líneas a enviado.
4. El sistema publica evento local para cocina e impresión.

Postcondiciones:

1. Cocina recibe comanda.

### UC-07 Modificar pedido ya enviado

Actor: MESERO.

Flujo principal:

1. Abrir pedido existente.
2. Agregar, reducir o cancelar líneas según permiso.
3. El sistema registra cambios antes y después.
4. El sistema genera comanda diferencial.

Postcondiciones:

1. Historial completo de cambios.

### UC-08 Gestionar preparación en cocina

Actor: COCINA.

Flujo principal:

1. Consultar comandas pendientes.
2. Tomar pedido.
3. Cambiar estado a preparando.
4. Cambiar estado a listo al terminar.
5. El sistema notifica al mesero.

### UC-09 Entregar pedido a mesa

Actor: MESERO.

Flujo principal:

1. Consultar pedidos listos.
2. Entregar al cliente.
3. Confirmar entrega.
4. El sistema actualiza estado a entregado.

### UC-10 Separar cuenta

Actor: MESERO o CAJERO.

Precondiciones:

1. Pedido activo no facturado.

Flujo principal:

1. Seleccionar líneas o valores a separar.
2. Crear subcuentas vinculadas al pedido origen.
3. Recalcular impuestos y saldos.

Postcondiciones:

1. Cuentas parciales listas para cobro.

### UC-11 Generar factura

Actor: CAJERO.

Precondiciones:

1. Pedido entregado o autorizado para facturación.
2. Caja abierta.

Flujo principal:

1. Seleccionar pedido.
2. Validar líneas activas y total.
3. Tomar siguiente consecutivo local.
4. Generar factura y líneas.
5. Cambiar estado del pedido a facturando o facturado según pago.

Postcondiciones:

1. Factura registrada.

Excepciones:

1. Pedido cancelado.
2. Consecutivo inconsistente.

### UC-12 Registrar pago

Actor: CAJERO.

Flujo principal:

1. Seleccionar factura.
2. Elegir método o combinación de métodos.
3. Registrar montos.
4. Validar total pagado.
5. Calcular cambio si aplica.
6. Persistir pago y movimiento de caja.
7. Marcar factura como pagada.

Postcondiciones:

1. Pago aplicado.
2. Caja actualizada.

### UC-13 Cerrar mesa

Actor: MESERO o CAJERO.

Precondiciones:

1. Pedido completamente facturado y pagado.

Flujo principal:

1. Validar ausencia de saldo pendiente.
2. Cerrar sesión de mesa.
3. Cambiar estado de mesa a libre.

### UC-14 Registrar entrada de inventario

Actor: ADMINISTRADOR.

Flujo principal:

1. Seleccionar insumo.
2. Registrar cantidad, costo y motivo.
3. Guardar movimiento.
4. Actualizar existencia y kardex.

### UC-15 Descontar inventario por receta

Actor: Sistema.

Disparador:

1. Confirmación de venta de producto con receta activa.

Flujo principal:

1. Consultar receta vigente.
2. Multiplicar cantidades por cantidad vendida.
3. Validar existencias.
4. Generar movimientos de salida.
5. Actualizar kardex.

Excepciones:

1. Inventario insuficiente.

### UC-16 Registrar domicilio

Actor: MESERO, CAJERO o ADMINISTRADOR.

Flujo principal:

1. Registrar cliente o seleccionarlo.
2. Registrar dirección, referencia y teléfono.
3. Crear pedido de domicilio.
4. Asignar estado recibido.

### UC-17 Asignar domiciliario

Actor: ADMINISTRADOR o CAJERO.

Flujo principal:

1. Seleccionar domicilio listo.
2. Asignar domiciliario.
3. Cambiar estado a en camino.
4. Registrar hora de salida.

### UC-18 Confirmar entrega de domicilio

Actor: DOMICILIARIO.

Flujo principal:

1. Abrir pedido asignado.
2. Confirmar entrega.
3. Registrar fecha, hora y observación opcional.
4. Cambiar estado a entregado.

### UC-19 Anular factura

Actor: CAJERO o ADMINISTRADOR con permiso.

Precondiciones:

1. Factura existente.
2. Motivo de anulación requerido.

Flujo principal:

1. Seleccionar factura.
2. Ingresar motivo.
3. Confirmar credencial de autorización si aplica.
4. Marcar factura como anulada.
5. Revertir estado financiero y generar trazabilidad.

### UC-20 Abrir y cerrar caja

Actor: CAJERO.

Flujo principal apertura:

1. Registrar fondo inicial.
2. Crear sesión de caja.

Flujo principal cierre:

1. Calcular ventas, pagos y movimientos.
2. Registrar conteo real.
3. Determinar sobrante o faltante.
4. Cerrar caja.

### UC-21 Sincronizar datos

Actor: Sistema.

Disparadores:

1. Recuperación de Internet.
2. Ejecución programada.
3. Ejecución manual.

Flujo principal:

1. Detectar conectividad.
2. Leer outbox local pendiente.
3. Enviar lote incremental.
4. Confirmar ACK por elemento.
5. Marcar registros sincronizados.
6. Consultar cambios remotos posteriores al último checkpoint.
7. Aplicar cambios remotos idempotentes.

Postcondiciones:

1. Checkpoint actualizado.

### UC-22 Generar respaldo

Actor: ADMINISTRADOR o Sistema.

Flujo principal:

1. Congelar punto consistente de base local.
2. Exportar base, archivos adjuntos y configuración.
3. Firmar o etiquetar respaldo con fecha.
4. Registrar en histórico de respaldos.

### UC-23 Restaurar respaldo

Actor: SUPER_ADMIN o ADMINISTRADOR autorizado.

Flujo principal:

1. Seleccionar respaldo.
2. Validar integridad.
3. Confirmar restauración.
4. Reemplazar base local.
5. Regenerar índices, reabrir servicios y registrar auditoría.

## 12. Historias de usuario

### Épica 1. Operación en salón

HU-01. Como mesero quiero abrir una mesa para iniciar atención sin depender de Internet.

HU-02. Como mesero quiero agregar productos y observaciones a un pedido para transmitir correctamente la solicitud del cliente.

HU-03. Como mesero quiero modificar un pedido ya enviado para reflejar cambios solicitados por el cliente con trazabilidad.

HU-04. Como mesero quiero transferir una mesa a otro mesero para continuar la atención sin perder historial.

HU-05. Como cajero quiero separar la cuenta por cliente para cobrar consumos individuales.

### Épica 2. Cocina y preparación

HU-06. Como cocinero quiero ver las comandas pendientes para preparar pedidos en orden.

HU-07. Como cocinero quiero marcar un pedido como listo para avisar al mesero.

### Épica 3. Facturación y recaudo

HU-08. Como cajero quiero generar una factura desde un pedido para formalizar la venta.

HU-09. Como cajero quiero registrar pagos mixtos para aceptar múltiples medios en una sola factura.

HU-10. Como cajero quiero calcular el cambio automáticamente para evitar errores de caja.

HU-11. Como administrador quiero anular una factura con motivo para conservar control y trazabilidad.

### Épica 4. Inventario y recetas

HU-12. Como administrador quiero definir recetas por producto para descontar insumos automáticamente al vender.

HU-13. Como administrador quiero bloquear ventas sin inventario suficiente para evitar faltantes no controlados.

HU-14. Como administrador quiero consultar kardex para rastrear movimientos por insumo.

### Épica 5. Domicilios

HU-15. Como operador quiero registrar un domicilio para gestionar pedidos de entrega.

HU-16. Como administrador quiero asignar un domiciliario para controlar salida y entrega.

HU-17. Como domiciliario quiero confirmar la entrega para cerrar el ciclo operativo.

### Épica 6. Gobierno y continuidad

HU-18. Como administrador quiero generar respaldos automáticos para proteger la operación.

HU-19. Como administrador quiero sincronizar datos cuando haya Internet sin detener la operación local.

HU-20. Como super administrador quiero diagnosticar fallas de sincronización para mantener consistencia multi-sede.

## 13. Flujos operativos

### 13.1 Flujo de mesa y pedido

```mermaid
flowchart TD
    A[Mesa libre] --> B[Abrir mesa]
    B --> C[Crear sesion de mesa]
    C --> D[Crear pedido]
    D --> E[Agregar lineas y observaciones]
    E --> F[Guardar localmente]
    F --> G[Enviar a cocina]
    G --> H[Cocina prepara]
    H --> I[Pedido listo]
    I --> J[Mesero entrega]
    J --> K[Solicitar cuenta]
    K --> L[Facturar]
    L --> M[Registrar pago]
    M --> N[Cerrar mesa]
```

### 13.2 Flujo de domicilio

```mermaid
flowchart TD
    A[Registrar cliente] --> B[Crear pedido de domicilio]
    B --> C[Confirmar datos de entrega]
    C --> D[Enviar a cocina]
    D --> E[Preparando]
    E --> F[Listo]
    F --> G[Asignar domiciliario]
    G --> H[En camino]
    H --> I[Entregado]
    I --> J[Pago final o confirmacion de pago]
```

### 13.3 Flujo de inventario por venta

```mermaid
flowchart TD
    A[Pedido facturable] --> B[Confirmar venta]
    B --> C[Consultar receta activa]
    C --> D[Validar existencia]
    D -->|Suficiente| E[Generar salidas de inventario]
    D -->|Insuficiente| F[Bloquear o registrar excepcion]
    E --> G[Actualizar kardex]
    G --> H[Persistir evento para sincronizacion]
```

### 13.4 Flujo de sincronización

```mermaid
flowchart TD
    A[Detector de conectividad] --> B{Hay internet}
    B -->|No| C[Continuar operacion local]
    B -->|Si| D[Leer outbox local]
    D --> E[Enviar lote incremental]
    E --> F[Recibir ACK]
    F --> G[Marcar como sincronizado]
    G --> H[Consultar cambios remotos]
    H --> I[Aplicar cambios idempotentes]
    I --> J[Actualizar checkpoint]
```

## 14. Matriz de permisos por actor

1. SUPER_ADMIN: licenciamiento, soporte, restauración avanzada, diagnóstico de sincronización, administración multi-restaurante.
2. ADMINISTRADOR: configuración, productos, categorías, recetas, inventario, usuarios, reportes, auditoría, respaldos, sincronización manual.
3. MESERO: abrir mesa, crear pedido, editar pedido, consultar estados, transferir mesa según permiso, solicitar división de cuenta.
4. COCINA: consultar comandas, cambiar estados de preparación, reportar listo y entregado a pase.
5. CAJERO: apertura y cierre de caja, facturación, pagos, reimpresiones, anulaciones según permiso.
6. DOMICILIARIO: consultar pedidos asignados, actualizar estado en camino y entregado.

Permisos sensibles recomendados:

1. Anular factura.
2. Eliminar línea enviada.
3. Reabrir mesa cerrada.
4. Ajustar inventario.
5. Restaurar respaldo.
6. Reprocesar sincronización.
7. Modificar consecutivos.

## 15. Estados y transiciones

### 15.1 Mesas

1. LIBRE.
2. RESERVADA.
3. OCUPADA.
4. FACTURANDO.
5. FUERA_SERVICIO.

Transiciones válidas:

1. LIBRE a RESERVADA.
2. LIBRE a OCUPADA.
3. RESERVADA a OCUPADA.
4. OCUPADA a FACTURANDO.
5. FACTURANDO a LIBRE.
6. Cualquier estado operativo a FUERA_SERVICIO solo con autorización y sin sesión activa.

### 15.2 Pedidos

1. PENDIENTE.
2. ENVIADO.
3. PREPARANDO.
4. LISTO.
5. ENTREGADO.
6. FACTURADO.
7. CANCELADO.

### 15.3 Domicilios

1. RECIBIDO.
2. CONFIRMADO.
3. PREPARANDO.
4. LISTO.
5. EN_CAMINO.
6. ENTREGADO.
7. CANCELADO.

## 16. Persistencia local

### 16.1 Motor

SQLite como base principal local con modo WAL para mejorar concurrencia y tolerancia a cierres inesperados.

### 16.2 Estrategia de durabilidad

1. Confirmación de escritura en cada transacción crítica.
2. Transacciones atómicas para pedido, factura, pago e inventario.
3. Índices por uuid, restaurant_id, estado, fechas y sync_status.
4. Uso de secuencias locales para documentos.
5. Registro de outbox transaccional dentro de la misma confirmación local.

### 16.3 Datos persistidos obligatorios

1. Configuración.
2. Usuarios y roles.
3. Mesas y sesiones.
4. Pedidos y comandas.
5. Facturas y pagos.
6. Inventario y recetas.
7. Clientes y domicilios.
8. Auditoría.
9. Colas de sincronización.
10. Metadatos de respaldo.

## 17. Estrategia de sincronización

### 17.1 Objetos sincronizables

1. Usuarios.
2. Productos.
3. Ventas.
4. Inventario.
5. Clientes.
6. Domicilios.

### 17.2 Patrón recomendado

Patrón Outbox/Inbox con checkpoints incrementales.

### 17.3 Flujo técnico

1. Una operación local confirma transacción.
2. En la misma transacción se crea evento en outbox.
3. Un worker local detecta conectividad y procesa lotes.
4. Cada mensaje lleva uuid, versión, entidad, operación, marca temporal y payload.
5. El receptor responde con ACK idempotente.
6. El emisor actualiza sync_status.
7. El sistema consulta cambios remotos desde el último checkpoint.
8. Los cambios remotos se aplican con validación de versión.

### 17.4 Políticas de conflicto

1. Catálogos: gana mayor versión o actualización más reciente.
2. Ventas y facturas: prioridad absoluta del origen local que emitió la transacción.
3. Inventario: no sobrescribir movimientos; sincronizar solo movimientos, nunca saldos calculados.
4. Clientes: merge por uuid y actualización más reciente, preservando teléfonos no vacíos.
5. Domicilios: la transición de estado más avanzada prevalece si no contradice una anulación.

### 17.5 Reintentos y tolerancia a fallos

1. Reintento exponencial con límite configurable.
2. Cola de errores separada para inspección administrativa.
3. La falla de un mensaje no detiene el resto del lote.
4. La operación local nunca se bloquea por saturación de cola.

## 18. Respaldo y recuperación

### 18.1 Respaldo manual

1. Ejecutado por administrador.
2. Genera copia consistente de base y adjuntos.
3. Registra usuario, fecha y resultado.

### 18.2 Respaldo automático

1. Programado por horario o frecuencia.
2. Retención configurable.
3. Validación posterior mediante checksum.

### 18.3 Restauración

1. Solo por perfiles autorizados.
2. Requiere confirmación explícita.
3. Debe reconstruir checkpoint de sincronización.
4. Debe quedar auditada.

## 19. Requerimientos no funcionales

1. Tiempo máximo de respuesta local para operaciones estándar: 2 segundos.
2. Disponibilidad offline operativa: 99%.
3. Trazabilidad total de cambios y anulaciones.
4. Persistencia local sobre SQLite.
5. Arquitectura modular y escalable para múltiples restaurantes.
6. Compatibilidad con Windows y Raspberry Pi 4.
7. Recuperación automática tras cierre inesperado usando base local consistente.
8. Seguridad local con contraseñas hasheadas, control de sesión y permisos por rol.
9. Impresión y sincronización desacopladas de los flujos transaccionales.

## 20. Recomendaciones técnicas para desarrollo

1. Implementar arquitectura hexagonal o modular monolith con límites por dominio.
2. Separar comandos transaccionales de consultas de reportes.
3. Usar un bus interno de eventos para cocina, impresión, inventario y sincronización.
4. Modelar estados con máquinas de estado explícitas para mesas, pedidos, facturas y domicilios.
5. Mantener migraciones versionadas para SQLite.
6. Implementar pruebas de reinicio abrupto, pérdida de red y recuperación desde respaldo.
7. Diseñar impresión y sincronización como workers reintentables.

## 21. Backlog inicial sugerido por fases

### Fase 1. Núcleo operativo

1. Autenticación local.
2. Roles y permisos.
3. Configuración del restaurante.
4. Mesas.
5. Pedidos.
6. Cocina.
7. Facturación.
8. Pagos.
9. Caja.

### Fase 2. Control operativo

1. Clientes.
2. Domicilios.
3. Inventario.
4. Recetas.
5. Kardex.
6. Auditoría.

### Fase 3. Gobierno y escalabilidad

1. Reportes.
2. Respaldos.
3. Sincronización incremental.
4. Multi-restaurante.
5. Licenciamiento.

## 22. Criterios de aceptación globales

1. El sistema permite vender, facturar y cobrar sin Internet.
2. Tras reiniciar equipo o aplicación, los datos previos permanecen íntegros.
3. Una venta confirmada genera trazabilidad completa de pedido, factura, pago e inventario.
4. Los estados de cocina y domicilios conservan historial.
5. Los respaldos pueden restaurarse sin pérdida estructural.
6. La sincronización puede fallar sin afectar la operación local.
7. No se permite inventario negativo cuando la política de control estricto está activa.

## 23. Resultado esperado para desarrollo

Este documento deja definido el alcance funcional, reglas de negocio, entidades, relaciones, casos de uso, historias de usuario, flujos operativos, persistencia local y sincronización para iniciar diseño técnico detallado, modelado de base de datos, API local, servicios de dominio y pruebas operativas del Sistema POS Offline First para restaurantes.

## 24. Arquitectura técnica cliente-servidor local

### 24.1 Topología objetivo

El sistema debe operar sobre una red local Wi-Fi del restaurante, donde múltiples clientes se conectan a un mini servidor local que actúa como nodo central operativo.

```mermaid
flowchart LR
    POS[POS Principal<br/>Web / futura desktop]
    WAITER[App Mesero<br/>APK Android]
    KITCHEN[Cocina<br/>Web hoy / futura desktop]
    SERVER[Mini Servidor Local<br/>API + SSE/WebSocket + SQLite]

    POS --> SERVER
    WAITER --> SERVER
    KITCHEN --> SERVER
```

### 24.2 Principios de despliegue

1. El mini servidor local corre en el equipo principal del restaurante o en una mini PC dedicada dentro de la red local.
2. El backend debe escuchar tanto en loopback como en la IP LAN del dispositivo anfitrión para permitir acceso desde la APK del mesero y el cliente de cocina.
3. SQLite permanece en el nodo servidor local y ningún cliente secundario escribe archivos directamente en la base.
4. Todas las aplicaciones cliente se conectan por HTTP local para comandos y por SSE o WebSocket para actualizaciones en tiempo real.
5. La pérdida de Internet no afecta la operación porque todos los clientes dependen únicamente del servidor local y de la red interna.
6. Si falla temporalmente el Wi-Fi, el servidor local conserva integridad de la operación y los clientes deben reintentar sincronización con política de reconexión.

### 24.3 Responsabilidades por componente

#### POS principal

1. Administración operativa del restaurante.
2. Gestión de mesas, pedidos, cuentas, caja y facturación.
3. Parametrización, usuarios, roles y configuración.
4. Supervisión de estados y monitoreo general.

#### App de mesero APK

1. Inicio de sesión operativo por PIN o credenciales locales.
2. Visualización de mesas asignadas y mesas disponibles.
3. Apertura de mesas y creación de pedidos.
4. Edición de líneas, observaciones, transferencias y división de cuentas.
5. Consulta de estados de cocina y solicitudes del cliente.
6. Solicitud de cuenta o cobro.

#### Cocina desktop

1. Recepción y visualización de comandas.
2. Cambio de estados de preparación.
3. Notificación de pedidos listos.
4. Reporte de incidencias de producción.

#### Mini servidor local

1. Exponer API operativa única para todos los clientes.
2. Ejecutar reglas de negocio y validaciones.
3. Persistir transacciones en SQLite.
4. Emitir eventos operativos a clientes conectados.
5. Gestionar autenticación local, permisos, terminales y sesiones.
6. Mantener auditoría, outbox y sincronización externa opcional.

### 24.4 Canal de comunicación recomendado

1. HTTP REST local para comandos y consultas de negocio.
2. SSE como opción inicial para clientes web y desktop web.
3. WebSocket como extensión recomendada si la APK necesita canal bidireccional más robusto o mejor reconexión en segundo plano.
4. Los eventos publicados deben ser de dominio y no dependientes de UI.

### 24.5 Contrato general de integración local

1. Todo comando exitoso debe persistir primero en SQLite.
2. Después de confirmar la transacción local, el backend publica evento operativo.
3. Los clientes refrescan solo las vistas afectadas por el evento recibido.
4. Ningún cliente debe mantener estado autoritativo fuera del servidor local.
5. Todo cliente debe identificarse con `terminalId`, `clientType` y `sessionId` cuando aplique.

### 24.6 Tipos de cliente reconocidos

1. `pos-main`
2. `waiter-apk`
3. `kitchen-desktop`
4. `public-qr`
5. `admin-console`

### 24.7 Requisitos de red local

1. Descubrimiento o configuración manual de IP del servidor local.
2. Puerto operativo fijo o configurable, por ejemplo `3456`.
3. Política clara de reconexión en clientes móviles y desktop.
4. Timeouts cortos para operaciones interactivas y reconexión automática para eventos.
5. Mensajes operativos legibles cuando el cliente pierde conectividad con el mini servidor.

## 25. Contrato API exacto para la APK del mesero

### 25.1 Objetivo del contrato

La APK del mesero debe consumir un subconjunto especializado de la API local, centrado en operación de salón. No debe reutilizar pantallas del POS principal; debe reutilizar dominio, seguridad y persistencia del servidor local.

### 25.2 Autenticación y sesión

#### POST `/api/auth/login`

Uso: iniciar sesión local del mesero.

Request:

1. `email` o identificador.
2. `pin` o credencial operativa.
3. `terminalId`.
4. `clientType = waiter-apk`.

Response:

1. `session`.
2. `user`.
3. `permissions`.
4. `restaurant`.

#### GET `/api/auth/session`

Uso: recuperar sesión activa del dispositivo.

#### POST `/api/auth/logout`

Uso: cerrar sesión local del dispositivo.

### 25.3 Mesas del mesero

#### GET `/api/waiter/tables`

Uso: listar mesas visibles para el mesero.

Query params sugeridos:

1. `status` opcional.
2. `waiterId` opcional si aplica filtrado por asignación.
3. `locationType` opcional.

Response:

1. `tables[]` con estado, capacidad, mesero asignado, pedido activo, cuentas activas y alertas.

#### GET `/api/waiter/tables/:tableId`

Uso: detalle operativo de una mesa.

Response:

1. `table`.
2. `activeOrder`.
3. `accounts`.
4. `kitchenSummary`.
5. `serviceAlerts`.

#### POST `/api/waiter/tables/:tableId/open`

Uso: abrir mesa.

Request:

1. `guests`.
2. `notes` opcional.

#### PATCH `/api/waiter/tables/:tableId/transfer`

Uso: transferir mesa a otro mesero con permiso.

Request:

1. `targetWaiterId`.
2. `reason` opcional.

#### PATCH `/api/waiter/tables/:tableId/status`

Uso: actualizar estado operativo permitido para mesero.

Request:

1. `status`.

### 25.4 Pedidos del mesero

#### GET `/api/waiter/orders/active`

Uso: listar pedidos activos del mesero o de sus mesas.

#### GET `/api/waiter/orders/:orderId`

Uso: detalle completo del pedido y sus cuentas.

Response:

1. `order`.
2. `accounts[]`.
3. `kitchenTimeline[]`.
4. `auditSummary[]` opcional.

#### POST `/api/waiter/tables/:tableId/orders`

Uso: crear pedido inicial para una mesa.

Request:

1. `guests`.
2. `notes` opcional.
3. `items[]` opcional.

#### POST `/api/waiter/orders/:orderId/items`

Uso: agregar línea al pedido.

Request:

1. `menuItemId`.
2. `quantity`.
3. `notes` opcional.

#### PATCH `/api/waiter/orders/:orderId/items/:itemId`

Uso: actualizar cantidad u observación de una línea.

Request:

1. `quantity`.
2. `notes` opcional.

#### DELETE `/api/waiter/orders/:orderId/items/:itemId`

Uso: retirar línea del pedido con validación de permisos.

#### POST `/api/waiter/orders/:orderId/send-to-kitchen`

Uso: enviar a cocina líneas nuevas o modificadas.

Response:

1. `order` actualizado.
2. `kitchenDispatch`.
3. `message`.

#### GET `/api/waiter/orders/:orderId/kitchen-status`

Uso: ver resumen de preparación del pedido.

Response:

1. `status` del pedido.
2. `lines[]` con estado por línea.
3. `readyCount`.
4. `pendingCount`.

### 25.5 Cuentas y cobro solicitado por el mesero

#### GET `/api/waiter/orders/:orderId/accounts`

Uso: listar cuentas activas del pedido.

#### POST `/api/waiter/orders/:orderId/accounts`

Uso: crear cuenta adicional.

#### PATCH `/api/waiter/orders/:orderId/accounts/:accountId/select`

Uso: seleccionar cuenta activa en el cliente del mesero si se quiere mantener endpoint explícito.

#### POST `/api/waiter/orders/:orderId/split`

Uso: dividir cuenta por líneas o por monto.

Request:

1. `mode = items | amount | guest`.
2. `sourceAccountId`.
3. `targetAccountLabel`.
4. `items[]` o `amount` según modo.

#### POST `/api/waiter/orders/:orderId/request-billing`

Uso: solicitar cuenta o cobro a caja.

Request:

1. `accountId` opcional.
2. `note` opcional.

Response:

1. `message`.
2. `serviceAlert`.

### 25.6 Consultas del catálogo para mesero

#### GET `/api/waiter/catalog`

Uso: cargar categorías y productos vigentes para venta.

Query params sugeridos:

1. `categoryId` opcional.
2. `search` opcional.
3. `availableOnly` opcional.

### 25.7 Alertas y notificaciones operativas

#### GET `/api/waiter/alerts`

Uso: listar alertas relevantes para el mesero.

Incluye:

1. pedidos listos.
2. solicitudes QR de atención.
3. solicitudes de cuenta.
4. incidencias de cocina.

#### PATCH `/api/waiter/alerts/:alertId/read`

Uso: marcar alerta como leída o atendida por mesero.

### 25.8 Tiempo real para la APK

#### GET `/api/events`

Uso: suscripción SSE inicial.

Eventos mínimos requeridos para mesero:

1. `table-updated`
2. `order-opened`
3. `order-item-added`
4. `order-item-updated`
5. `order-item-deleted`
6. `order-status-updated`
7. `order-account-created`
8. `service-alert-created`
9. `service-alert-resolved`
10. `customer-qr-order-created`
11. `kitchen-order-ready`
12. `kitchen-order-delivered`

## 25.11 Especificación separada de eventos en tiempo real por cliente

### Canal base

1. Endpoint inicial recomendado: `GET /api/events`.
2. Evento transportado: `operations-updated`.
3. Payload base:

```json
{
    "type": "order-item-added",
    "timestamp": "2026-08-09T18:00:00.000Z"
}
```

### Eventos para POS principal

El POS principal debe reaccionar como consola operativa central.

Eventos mínimos:

1. `connected`
2. `settings-updated`
3. `design-theme-updated`
4. `table-created`
5. `table-updated`
6. `table-deleted`
7. `table-status-updated`
8. `tables-reordered`
9. `order-opened`
10. `order-item-added`
11. `order-item-updated`
12. `order-item-deleted`
13. `order-guests-updated`
14. `order-account-created`
15. `order-account-selected`
16. `order-discount-updated`
17. `order-paid`
18. `order-closed`
19. `order-status-updated`
20. `order-sent-to-kitchen`
21. `service-alert-created`
22. `service-alert-resolved`
23. `customer-qr-order-created`
24. `qr-settings-updated`

Acciones esperadas del POS:

1. Refrescar mesas activas.
2. Refrescar cuentas y orden activa seleccionada.
3. Refrescar alertas operativas.
4. Refrescar configuración visual u operativa cuando corresponda.

### Eventos para mesero APK

La app del mesero debe reaccionar solo a eventos relevantes para servicio en salón.

Eventos mínimos:

1. `connected`
2. `table-created`
3. `table-updated`
4. `table-status-updated`
5. `table-transferred`
6. `order-opened`
7. `order-item-added`
8. `order-item-updated`
9. `order-item-deleted`
10. `order-guests-updated`
11. `order-account-created`
12. `order-account-selected`
13. `order-status-updated`
14. `order-sent-to-kitchen`
15. `service-alert-created`
16. `service-alert-resolved`
17. `customer-qr-order-created`
18. `order-closed`

Eventos semánticos recomendados a introducir si se separa el bus por dominio:

1. `kitchen-order-ready`
2. `kitchen-order-delivered`
3. `billing-request-created`
4. `billing-request-resolved`

Acciones esperadas de la APK:

1. Refrescar solo mesas visibles del mesero.
2. Refrescar pedido activo de la mesa abierta.
3. Mostrar notificación local cuando cocina marque un pedido como listo.
4. Mostrar notificación cuando el cliente genere alerta o autoservicio QR.

### Eventos para cocina desktop

La cocina debe reaccionar solo a cambios de comandas y estados operativos.

Eventos mínimos:

1. `connected`
2. `order-opened`
3. `order-item-added`
4. `order-item-updated`
5. `order-item-deleted`
6. `order-sent-to-kitchen`
7. `order-status-updated`
8. `customer-qr-order-created`
9. `order-closed`

Eventos semánticos recomendados a introducir:

1. `kitchen-ticket-created`
2. `kitchen-ticket-updated`
3. `kitchen-ticket-cancelled`

Acciones esperadas de cocina:

1. Refrescar tablero de producción.
2. Reordenar prioridad de comandas visibles.
3. Mostrar altas por nuevos pedidos o cambios diferenciales.

### Política de evolución del contrato de eventos

1. Todo evento nuevo debe documentar cliente consumidor primario.
2. Los nombres de eventos deben describir hechos de dominio, no acciones de UI.
3. Los clientes deben ignorar eventos desconocidos sin fallar.
4. Si el payload evoluciona, debe mantenerse compatibilidad con la versión anterior mientras existan clientes desplegados.

### 25.9 Encabezados obligatorios para clientes remotos

1. `x-pos-terminal-id`
2. `x-pos-client-type`
3. `x-pos-app-version`
4. `x-pos-device-name` opcional
5. `x-pos-session-id` cuando aplique

### 25.10 Reglas de seguridad del cliente APK

1. La APK no puede aplicar descuentos si el rol no lo permite.
2. La APK no puede registrar pagos ni cerrar caja.
3. La APK no puede modificar precios o configuración.
4. Toda acción de mesa o pedido debe validarse en servidor, aunque el cliente la oculte visualmente.

## 26. Arquitectura técnica detallada del mini servidor local

### 26.1 Capas internas recomendadas

1. `API layer`: rutas HTTP, autenticación, validación, serialización.
2. `Application layer`: casos de uso como abrir mesa, agregar línea, enviar a cocina, solicitar cobro.
3. `Domain layer`: reglas de transición, cálculo de totales, políticas de permiso.
4. `Persistence layer`: SQLite, repositorios, migraciones, transacciones.
5. `Realtime layer`: SSE o WebSocket, publicación de eventos.
6. `Sync layer`: outbox, workers, checkpoints, sincronización externa opcional.

### 26.2 Módulos mínimos del servidor

1. `auth`
2. `users-roles`
3. `tables`
4. `orders`
5. `kitchen`
6. `billing`
7. `payments`
8. `service-alerts`
9. `qr-self-service`
10. `catalog`
11. `audit`
12. `sync`

### 26.3 Requisitos de ejecución local

1. Debe soportar reinicio automático del proceso.
2. Debe registrar logs rotativos locales.
3. Debe exponer estado del servidor, IP LAN, puerto y versión.
4. Debe poder empaquetarse como servicio de Windows o proceso residente.

## 27. Plan de refactor del proyecto actual

### 27.1 Objetivo del refactor

Convertir la implementación actual, hoy mayormente monolítica en frontend, en una plataforma local multi-cliente donde POS principal, mesero APK y cocina desktop compartan el mismo mini servidor local y la misma SQLite.

### 27.2 Estado actual resumido

1. El backend local ya concentra gran parte de la persistencia y lógica operativa.
2. El POS principal, cocina y experiencia móvil comparten hoy el mismo frontend React.
3. La pantalla móvil actual mezcla experiencia pública QR y operación interna de mesero.
4. Cocina funciona como pantalla interna, no como cliente independiente formal.

### 27.3 Meta de refactor

1. Mantener un solo backend local.
2. Extraer clientes separados por actor.
3. Eliminar dependencias implícitas entre vistas del mismo frontend cuando representen clientes distintos.
4. Formalizar contratos API y eventos para consumo externo.

### 27.4 Fases de refactor

#### Fase R1. Consolidación del backend

1. Mover toda regla crítica de pedidos, cuentas, mesas y cocina al servidor local.
2. Asegurar que cada operación relevante tenga endpoint propio y evento publicado.
3. Introducir encabezados de identificación por tipo de cliente.
4. Separar servicios internos por dominio.

Resultado esperado:

1. El backend se vuelve el único dueño del estado operativo.

#### Fase R2. Contratos y eventos multi-cliente

1. Definir y congelar contratos JSON para POS, mesero y cocina.
2. Estabilizar `/api/events` o incorporar WebSocket complementario.
3. Tipar eventos de negocio y evitar eventos ambiguos dependientes de una sola UI.

Resultado esperado:

1. Los clientes pueden implementarse sin acoplarse al frontend actual.

#### Fase R3. Separación de cocina

1. Extraer la experiencia de cocina a un cliente dedicado.
2. Reutilizar componentes visuales solo si no arrastran dependencias del POS.
3. Consumir exclusivamente contratos del backend.
4. Preparar empaquetado posterior como desktop app.

Resultado esperado:

1. Cocina funciona como aplicación independiente sobre la LAN.

#### Fase R4. Separación de mesero

1. Separar experiencia pública QR de la operación interna del mesero.
2. Diseñar la app del mesero como cliente externo del backend.
3. Reusar dominio y contratos, no pantallas del POS principal.
4. Implementar flujo completo de mesas, pedidos, alertas y estados.

Resultado esperado:

1. La APK del mesero puede operar sin depender del shell React del POS.

#### Fase R5. Endurecimiento operativo

1. Incorporar auditoría por `clientType`, `terminalId` y `deviceName`.
2. Incorporar métricas de reconexión y fallos LAN.
3. Agregar pruebas de concurrencia entre POS, mesero y cocina.
4. Documentar instalación del mini servidor en red local.

Resultado esperado:

1. La plataforma queda lista para operación multi-dispositivo real.

### 27.5 Refactor recomendado en el repositorio actual

#### Backend

1. Extraer `server/index.js` hacia módulos por dominio.
2. Crear capa de servicios y capa de repositorios SQLite.
3. Centralizar publicación de eventos.
4. Crear rutas específicas `waiter`, `kitchen`, `billing`, `admin`.

#### Frontend actual POS

1. Mantenerlo como cliente `pos-main`.
2. Remover acoplamientos donde pantallas internas actúan como proxy de otras apps.
3. Consumir el mismo contrato formal que usarán cocina y mesero.

#### Cliente cocina

1. Separar `KitchenScreen` como base de un cliente propio.
2. Encapsular su provider para que dependa solo de auth, kitchen API y eventos.

#### Cliente mesero

1. Dejar de usar `MobileWaiterScreen` como contenedor mixto de QR + operación interna.
2. Dividir en dos productos:
3. `public-qr-client`
4. `waiter-operational-client`

### 27.6 Riesgos del refactor

1. Duplicar lógica de negocio entre frontend y backend.
2. Mantener eventos demasiado genéricos y obligar a recargas completas innecesarias.
3. Diseñar una APK atada a endpoints pensados solo para la UI web actual.
4. No distinguir adecuadamente sesión de usuario y sesión de terminal.

### 27.7 Criterios de aceptación del nuevo modelo multi-cliente

1. El POS principal puede crear o modificar pedidos y la cocina los refleja en tiempo real.
2. La APK del mesero puede abrir mesas, editar pedidos y solicitar cuenta desde la LAN.
3. La cocina puede cambiar estados y el mesero recibe la actualización sin recargar manualmente.
4. Ningún cliente secundario escribe fuera del backend local.
5. La caída de Internet no interrumpe la operación entre clientes dentro de la red local.
6. La caída y recuperación de un cliente remoto no rompe la integridad del pedido ni duplica acciones.