# Fase 0 - Auditoría del repositorio

Fecha: 2026-12-01

Alcance: inspección de la aplicación existente y preparación de la Fase 1. No se modificó código funcional ni la base de datos local.

## 1. Estado actual

- Repositorio `RestaurantPostCode`, rama `main`; al inicio de la auditoría no había cambios previos de código funcional.
- Frontend React 19 + TypeScript estricto + Vite 8 + Tailwind CSS 4.
- Aplicación Android existente mediante Capacitor.
- Backend Node.js ESM con Express y `better-sqlite3`; el esquema operativo se inicializa desde `server/index.js`.
- SQLite local en `local-data/resto-pos.sqlite`, con modo WAL y claves foráneas habilitadas. `local-data/` está excluido de Git.
- El repositorio contiene entradas/pantallas diferenciadas para POS, cocina, mesero y QR, además de módulos operativos de mesas, pedidos, catálogo, configuración, reportes y roles. El requerimiento objetivo es una sola app instalada, donde la sesión autenticada determine las opciones y módulos visibles; la consolidación debe preservar las vistas actuales.
- La comunicación frontend-backend usa API REST y eventos SSE en `/api/events`.
- La interfaz de configuración visual ya existe: modos claro/oscuro, tokens de color, tipografía y presets. Los cambios se guardan en SQLite y se conservan borradores locales en `localStorage`.
- La configuración operativa también se persiste localmente en SQLite.

## 2. Hallazgos sobre activación y acceso

- La activación es actualmente una condición de acceso transversal: existe una tabla `app_activation`, una ruta de activación y un middleware que bloquea numerosas rutas de operación hasta activarse.
- La pantalla de acceso principal y la pantalla de cocina presentan el flujo de activación.
- El inicio de sesión operativo por usuario/PIN, las sesiones por terminal y los permisos por rol son mecanismos separados que deben conservarse aunque se retire la activación.
- El alta inicial del sistema incluye un código de activación fijo en el servidor. No debe seguir siendo un mecanismo de seguridad ni trasladarse a la nube sin una decisión explícita de licenciamiento.
- El usuario solicita retirar esa activación global y reemplazarla por autorización de dispositivos: un límite de `N` dispositivos totales según contrato, con un secreto por plaza/dispositivo, no por rol ni por APK. Reutilizar un secreto en otro equipo transfiere la plaza y revoca el anterior cuando la autoridad disponible sincroniza.
- El cliente usará una sola app; después del login, el rol y los permisos definen si aparecen POS/caja, cocina, mesero y otras opciones. La cuenta administradora inicial será provisionada por el proveedor y podrá crear usuarios/roles de empleados.
- El usuario solicita una animación de bienvenida integrada al flujo inicial con la interfaz para ingresar el secreto de autorización; el login operativo se conserva y ocurre después de autorizar el dispositivo.
- El usuario prefiere permitir reemplazos sin Internet y sincronizar la revocación cloud después. La revocación es eventual si el nuevo dispositivo no puede contactar al nodo local; la ventana de coexistencia requiere aceptación explícita.

## 3. Hallazgos sobre operación offline y nube

- El nodo local ya puede procesar operaciones contra SQLite sin depender de que la nube esté disponible. La especificación existente declara la base local como fuente de verdad operativa.
- Esto no equivale todavía a operación completa cuando una tablet pierde acceso al servidor local: los clientes dependen de la API configurada y no se encontró persistencia operacional del cliente en IndexedDB, Service Worker ni una cola local de comandos.
- No se encontró una implementación de sincronización local-nube con outbox/inbox, ACK idempotentes, checkpoints, reintentos o resolución de conflictos.
- Tampoco se encontró aislamiento multi-tenant en el esquema SQLite actual.
- La documentación existente de túneles expone la API del nodo local; no describe un backend cloud conectado a una base de clientes en hosting compartido.
- No se inspeccionó el otro proyecto ni sus README: el acceso a esa lectura fue rechazado durante la sesión. La arquitectura cloud de esta auditoría se limita por ello a los datos que el usuario proporcionó y a `PROMPT-MAESTRO.md`.

## 4. Configuración de apariencia que se debe preservar

- `ThemeProvider` recupera el tema desde la API local y conserva una copia/borrador en `localStorage`.
- Los valores visuales se limitan a una lista permitida de tokens y se aplican al documento; hay edición de colores, tipografía, escala, radios, botones, tarjetas y etiquetas.
- La preferencia de modo claro/oscuro y los tokens viven en una fila de configuración visual local.
- El usuario confirmó que la apariencia se configura de forma común para todo el restaurante. La migración debe mantener las opciones y valores existentes sin reemplazar la pantalla ni restablecer el tema.

## 5. Riesgos y decisiones técnicas pendientes

| Prioridad | Hallazgo | Implicación |
| --- | --- | --- |
| Crítica | El estado de activación bloquea el backend y está acoplado a varios flujos y pantallas. | Retirar la barrera requiere una migración coordinada de API, UI y SQLite; el control de sesión, rol y permisos debe continuar. La nueva autorización de dispositivo es una función distinta. |
| Crítica | Hostinger tiene MariaDB 10.5, pero no hay una base creada ni una aplicación/proceso Node configurado en el plan reportado. | Confirmar soporte de despliegue y límites de API antes de decidir el backend cloud; ningún cliente se conecta directamente a MariaDB. |
| Alta | El código actual tiene distintas entradas para POS, cocina y mesero, mientras que el requerimiento objetivo es una sola app con interfaz por rol. | Definir un flujo único de autorización/login y consolidar navegación por rol sin perder las vistas existentes. |
| Alta | El POS local no tiene protocolo de sincronización cloud implementado. | Definir autoridad local, modelo de tenant, eventos, idempotencia, reintentos, ACK, conflictos y retención antes de sincronizar ventas o pagos. |
| Alta | Las tablets no tienen cola de operaciones propia cuando pierden la conexión con el servidor local. | Definir qué consultas pueden usar caché y qué comandos se bloquean o quedan pendientes; nunca mostrar como confirmado lo no persistido por una autoridad válida. |
| Alta | El helper `hashPin` no usa una función criptográfica de hashing de contraseñas y el servidor configura CORS sin una lista de orígenes. | Endurecer autenticación y política de orígenes antes de exponer API o credenciales a Internet. |
| Media | El esquema se crea/altera al arrancar el backend, sin historial de migraciones versionadas. | Incorporar migraciones reproducibles y respaldos antes de cambiar datos de instalaciones existentes. |
| Media | No se encontraron archivos de pruebas ni un script de test en `package.json`. | Fase 1 debe definir casos de aceptación y la estrategia automatizada disponible por módulo. |
| Media | El README raíz es mínimo y contiene bytes de texto duplicados/encoding inconsistente. | Actualizar la guía de instalación y despliegue una vez confirmada la arquitectura objetivo. |

## 6. Dependencias, comandos y verificaciones

- Runtime observado: Node.js 22.18.0 y npm 11.5.2. `.mise.toml` define Node 22 y pnpm 10.34.3.
- Datos del hosting informados por el usuario: Unlimited Web Hosting; MariaDB 10.5 disponible, sin bases de datos creadas; HTTPS activo; no se identificó versión Node.js, aplicación Node ni proceso Node configurado. Límites reportados: 120 procesos activos y 60 procesos de entrada. Estos datos no se verificaron directamente en el panel.
- Gestores presentes en el repositorio: `package-lock.json` y `pnpm-lock.yaml`. En esta sesión se usó `npm ci` según el lockfile npm; terminó correctamente y reportó 14 vulnerabilidades en dependencias (3 moderadas, 6 altas y 5 críticas). No se ejecutó una remediación automática.
- `npm run build`: correcto. Vite reportó el uso de `__dirname` en la configuración con el cargador nativo y un bundle principal superior a 500 kB; son advertencias, no fallos de compilación.
- No existe un comando de pruebas en `package.json`; la búsqueda de archivos `*.test.*` / `*.spec.*` no encontró pruebas.
- El servidor Vite se pudo abrir en el navegador cuando sus procesos estaban activos. El backend usa el puerto local 3456. No se hicieron escrituras manuales sobre SQLite.

## 7. Arquitectura propuesta para validar

1. **Operación del restaurante:** mantener la API local como autoridad de mesas, pedidos, cocina, caja y pagos; SQLite local conserva la operación cuando Internet falla.
2. **App de la LAN:** una sola app consume la API local y eventos SSE; después del login, rol y permisos muestran los módulos de POS/caja, cocina, mesero o administración. La pérdida del acceso al nodo local se trata aparte de una pérdida de Internet.
3. **Modo offline de cada cliente:** definir caché de lectura y una cola persistente únicamente para comandos que sean seguros de admitir fuera de línea. La interfaz distingue guardado local, pendiente de aceptación y sincronizado.
4. **Servicio cloud:** usar una API HTTPS protegida entre el nodo local y el servicio cloud. El motor remoto nunca se conecta directamente desde tablets ni desde el navegador. El cloud puede administrar cuentas de clientes/tenants y recibir réplicas operativas según el contrato de sincronización que se apruebe.
5. **Hosting compartido:** confirmar primero si el plan permite ejecutar una API Node.js continuamente y qué motor de base de datos ofrece. Si solo proporciona base de datos y hosting PHP, se debe elegir una API compatible o separar el servicio; no asumir que soporta NestJS/Node como proceso persistente.
6. **Autorización de dispositivos:** retirar la activación global local, conservar login/sesión/RBAC y asignar `N` plazas de dispositivo por tenant según contrato. Cada plaza tiene un secreto reutilizable para transferirla a otro equipo; la autoridad local/cloud mantiene un solo dispositivo activo confirmado y sincroniza revocaciones.
7. **Apariencia:** conservar el editor actual y migrar su persistencia como configuración común del restaurante, garantizando que las instalaciones existentes mantengan el tema.
8. **Evolución:** adaptar por módulos y contratos el backend actual; no reescribir todo el frontend ni cambiar de base local sin evidencia que lo justifique.

## 8. Preparación de la Fase 1

### Trabajo propuesto

- Convertir el requerimiento maestro y las reglas operativas existentes en historias de usuario, requisitos funcionales y no funcionales, reglas de negocio y criterios de aceptación.
- Definir los tres estados de conectividad: Internet y nodo local disponibles; Internet caído con LAN disponible; y cliente sin acceso al nodo local.
- Especificar el flujo de primer inicio de la app única: animación de bienvenida, autorización del dispositivo por secreto contractual, login y módulos por rol; retirar el gate global anterior sin tocar RBAC.
- Definir aislamiento por tenant entre la cuenta cloud, instalaciones/nodos locales y sucursales.
- Definir contrato de sincronización, autoridad de datos, idempotencia, conflictos, ACK, reintentos y visibilidad del estado.
- Acordar qué datos residen en Hostinger, qué base de datos y API ofrece el plan, y qué datos permanecen exclusivamente en SQLite local.
- Definir propiedad, alcance, sincronización y migración de la configuración visual y operativa.
- Crear una matriz requisito → caso de prueba para login, activación retirada, apariencia, desconexión, recuperación y sincronización.

### Criterios de salida de la Fase 1

- Ninguna operación de pedido, cocina o caja requiere Internet para completarse en el nodo local.
- Ningún cliente presenta como confirmado un comando que no haya sido aceptado y persistido por la autoridad definida.
- La política de datos cloud/local y el aislamiento de tenants están documentados y no exponen acceso directo a la base remota.
- Retirar activación no elimina autenticación operativa, permisos, auditoría ni recuperación segura de la instalación.
- La configuración de apariencia existente tiene una política de alcance y una ruta de migración que conserva los valores guardados.
- Los requisitos de hosting están verificados contra el plan real, no inferidos por el nombre del proveedor.

## 9. Decisiones que requieren confirmación antes de implementar

1. Definir recuperación/rotación del secreto cuando el cliente lo pierde o se filtra; no incluirlo dentro del APK.
2. ¿Cómo resolver dos transferencias del mismo secreto realizadas sin autoridad común y qué ventana de coexistencia se acepta?
3. ¿Qué datos operativos exactos se sincronizarán a la nube y por cuánto tiempo?
4. ¿Qué comandos puede guardar una tablet sin conexión al nodo local?
