# Fase 1 - Requisitos no funcionales

Estado: borrador para revisión. Los objetivos numéricos deberán probarse en el equipo y plan de hosting reales antes de fijarlos como SLA.

## Seguridad y privacidad

- **RNF-001:** Toda API pública cloud debe usar HTTPS y autenticar al nodo, tenant y dispositivo; no confiar en un `tenantId` enviado por el cliente como autorización única.
- **RNF-002:** Los secretos reutilizables de dispositivo deben generarse con aleatoriedad criptográfica, almacenarse como hash, asociarse a una sola plaza contractual y nunca registrarse en texto claro en logs.
- **RNF-003:** El APK único no debe contener claves privadas ni secretos de clientes capaces de autorizar instalaciones.
- **RNF-004:** Los PIN y credenciales operativas deben almacenarse con algoritmos seguros de hashing y verificación; la implementación actual requiere endurecimiento antes de exposición pública.
- **RNF-005:** Los permisos se verifican en el backend local en cada operación protegida. La autorización de dispositivo no reemplaza RBAC; la interfaz se deriva de la sesión del usuario.
- **RNF-006:** Los datos de cada restaurante deben aislarse por tenant en API, consultas, almacenamiento, auditoría y reportes.
- **RNF-007:** Minimizar los datos enviados a nube; excluir PII de clientes y credenciales; aplicar acceso por rol/sucursal y los objetivos de retención de RN-041/RN-042. Antes de producción deben validarse exportación, borrado/anonimización, purga de backups y cumplimiento local.

## Consistencia, durabilidad y recuperación

- **RNF-008:** SQLite local conserva la autoridad operativa del restaurante. La pérdida de Internet no invalida escrituras locales aceptadas.
- **RNF-009:** Pedidos, estados, pagos y movimientos financieros usan transacciones e idempotencia; los pagos confirmados son inmutables y las correcciones se modelan como operaciones auditables.
- **RNF-010:** La outbox local debe escribirse en la misma transacción que el cambio de dominio que sincroniza.
- **RNF-011:** Un ACK cloud solo cierra una operación pendiente si identifica la operación y la persistencia aceptada; fallos temporales no borran datos ni cola.
- **RNF-012:** La sincronización reintenta errores transitorios con espera progresiva y conserva fallos permanentes para diagnóstico.
- **RNF-013:** La estrategia de copia de seguridad local/cloud y restauración debe ser verificable antes de producción.
- **RNF-014:** Las migraciones SQLite/MariaDB deben ser versionadas, repetibles de forma controlada y compatibles con datos ya instalados.

## Disponibilidad y conectividad

- **RNF-015:** La función comercial cloud y la sincronización no deben bloquear servicio local de mesas, cocina, pedidos o pagos.
- **RNF-016:** El sistema distinguirá conectividad a Internet de conectividad al servidor local; un estado online del navegador no es prueba de que el POS pueda persistir una operación.
- **RNF-017:** Una activación/reemplazo offline se etiqueta como pendiente; el usuario ve que una instalación anterior puede permanecer autorizada en nube hasta que llegue la revocación.
- **RNF-018:** El plazo máximo de revocación offline queda por definir. La garantía de un solo dispositivo a través de redes aisladas no es inmediata sin un coordinador común.
- **RNF-019:** Las apps deben recuperar sesión/conexión tras suspensión o reinicio sin duplicar comandos.

## Hosting cloud

- **RNF-020:** Hostinger reportado: plan Unlimited Web Hosting, MariaDB 10.5 y HTTPS activo. Una captura de hPanel muestra la opción para crear una App web Node.js; falta verificar que el servicio desplegado conecte a MariaDB y confirmar límites efectivos del plan. No hay DB cloud de aplicación confirmada; se reportaron límites de 120 procesos y 60 procesos de entrada.
- **RNF-021:** Antes del despliegue se comprobarán runtime compatible, duración de procesos, tareas programadas/worker, límites de conexiones, backups, certificados, firewall y política de rotación de secretos.
- **RNF-022:** Solo la API cloud accede a MariaDB. Las credenciales de DB residen en configuración protegida del servidor y no se distribuyen en las apps.
- **RNF-023:** El entorno debe soportar separación de desarrollo/pruebas/producción y migraciones de MariaDB sin afectar ventas locales.

## Mantenibilidad, compatibilidad y experiencia

- **RNF-024:** Los cambios se integrarán en React/TypeScript/Vite y Express/SQLite existentes por etapas; no se hará una reescritura tecnológica sin justificarla.
- **RNF-025:** Una sola app debe funcionar en las plataformas actuales y Android/Capacitor, mostrando módulos por rol. Capacidades del dispositivo (almacenamiento, notificaciones, segundo plano) se validan por plataforma.
- **RNF-026:** La animación de bienvenida/autorización respeta `prefers-reduced-motion` y no bloquea el acceso más tiempo del necesario.
- **RNF-027:** El diseño visual, espacios y navegación actual se preservan salvo cambios mínimos del flujo de autorización solicitados explícitamente.
- **RNF-028:** La configuración visual es común al restaurante y conserva los valores persistidos durante cambios y migraciones.
- **RNF-029:** Los estados de guardado local, pendientes, sincronizados y fallidos son comprensibles y accesibles; no dependen solamente de color.
- **RNF-030:** Las operaciones estándar deben cumplir el objetivo preliminar de respuesta local de hasta 2 segundos indicado por la especificación existente, sujeto a medición en hardware real.
- **RNF-031:** Los flujos críticos dispondrán de pruebas unitarias, integración y escenarios de desconexión/reconexión. Actualmente no hay suite de pruebas identificada.

## Observabilidad

- **RNF-032:** Correlacionar logs con tenant, nodo, dispositivo, usuario/rol y `operationId`, evitando secretos, PIN y datos de pago sensibles.
- **RNF-033:** Administración puede distinguir dispositivos actuales/revocados, reemplazos pendientes, fallos de sync y último ACK sin alterar datos financieros.
- **RNF-034:** Las acciones de emisión, uso, transferencia, rotación y revocación de secretos son auditables por actor y fecha.
