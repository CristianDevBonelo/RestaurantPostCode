# Sistema Restaurante POS

Sistema de punto de venta para restaurantes. Una sola aplicacion sirve a los distintos perfiles: despues de iniciar sesion, el rol y sus permisos determinan los modulos y acciones disponibles.

## Que hace el sistema

- **Administrador:** configura el restaurante y su personal, consulta la operacion y administra catalogo, mesas y ajustes.
- **Mesero:** abre mesas, crea y actualiza pedidos, envia comandas y registra la entrega.
- **Cocina:** recibe las comandas y actualiza su preparacion hasta marcarlas listas.
- **Caja:** consulta los pedidos y cobra los que ya fueron entregados. Puede registrar pagos parciales o combinados (por ejemplo, efectivo y transferencia).

### Flujo de un pedido

1. El mesero abre una mesa disponible y crea el pedido; la mesa queda ocupada.
2. Al enviar la comanda, el pedido queda disponible para cocina y los demas modulos autorizados.
3. Cocina marca el pedido en preparacion y luego listo. Los cambios se comparten con las pantallas conectadas.
4. El mesero retira y entrega el pedido. Solo entonces queda habilitado para cobro.
5. Caja registra uno o varios medios de pago. Tarjeta y transferencia se registran como pagos confirmados manualmente por el cajero; no implican una integracion automatica con el banco o terminal de pago.
6. Al cubrir el saldo, el pedido se cierra y la mesa queda libre.

Los importes financieros se manejan en pesos colombianos (COP). El backend local es la autoridad para los pedidos y pagos; los datos no dependen de que la nube este disponible.

## Como esta construido

- **Interfaz:** React 19, TypeScript, Vite 8 y Tailwind CSS 4.
- **API operativa local:** Node.js, Express y SQLite (`better-sqlite3`).
- **Actualizaciones entre pantallas:** eventos del backend local (SSE) y la API.
- **Aplicacion Android:** Capacitor. Se distribuye una sola APK; no hay una APK separada por rol.
- **Persistencia:** la base SQLite del nodo local conserva catalogo, configuracion y operacion. Las migraciones financieras y del ciclo de pedidos estan versionadas y tienen pruebas.

### Operacion local y modo sin Internet

Hoy la API local se ejecuta como un proceso Node.js separado de la APK y persiste en SQLite en el equipo que levanta el servidor. Las tablets y otros equipos se conectan por la LAN. El flujo funciona sin Internet siempre que ese equipo y la red Wi-Fi local sigan disponibles.

La sincronizacion multiempresa con la nube **no esta implementada ni desplegada**. Se inicio un servicio cloud Node.js separado con comprobaciones de salud y conectividad MariaDB; aun no tiene endpoints de sincronizacion, autenticacion de dispositivos ni esquema cloud de negocio. Las tablas `sync_outbox`, `sync_inbox`, `sync_cursors`, `sync_conflicts`, `device_installations`, `device_slot_cache` y `device_transfer_requests` existen en las migraciones SQLite como base de esquema; por si solas no envian datos, autorizan dispositivos ni revocan instalaciones. Los documentos de `docs/` describen decisiones y requisitos, no necesariamente funcionalidades existentes.

La captura de hPanel compartida muestra la opcion **App web en Node.js**. Se eligio para probar una API cloud independiente en Hostinger; falta desplegarla y confirmar desde ese proceso la conexion a MariaDB y el comportamiento del plan.

## Servidor Android local: objetivo y estado

### Objetivo aprobado

La arquitectura objetivo es una sola APK para todos los roles. De las cuatro plazas contratadas, una instalacion Android se designa como **nodo principal local** y aloja la API operativa y la base SQLite del restaurante. Las otras instalaciones se conectan a ese nodo por Wi-Fi. El nodo local es la unica autoridad para confirmar mesas, pedidos, cocina, caja y pagos; las otras APK no mantienen bases independientes que puedan confirmar ventas por su cuenta.

Si se cae Internet pero la red Wi-Fi local sigue activa, las APK deben continuar operando contra el nodo Android. Cuando vuelve Internet, el nodo envia a Hostinger las operaciones pendientes mediante una API HTTPS; MariaDB se accede solo desde esa API, nunca directamente desde las APK. Los secretos de plaza autorizan instalaciones y son distintos del usuario/rol de cada empleado.

**Sin Internet no significa sin red local.** Si tambien se pierde el Wi-Fi o el nodo principal, las otras APK no pueden confirmar operaciones compartidas. Una revocacion remota tampoco puede llegar a un equipo aislado hasta que contacte al nodo o a la nube; el nodo local si puede revocar instalaciones que vuelvan a conectarse a su LAN.

### Que existe y que falta

- **Existe:** API Node.js/Express y SQLite para la operacion actual en un proceso local separado; eventos SSE; migraciones que reservan tablas para sincronizacion, dispositivos, transferencias y conflictos.
- **Todavia falta:** alojar el servicio dentro de Android, descubrimiento/conexion entre dispositivos, escoger el Android anfitrion, aplicar las autorizaciones y revocaciones, insertar las operaciones en la outbox, enviar/confirmar lotes con Hostinger y probar recuperacion ante cierre/reinicio del anfitrion.
- La APK actual es cliente de la API local; compilarla no convierte el telefono en servidor. La implementacion Android debe validar primero si conviene integrar un runtime Node compatible o construir un servicio nativo. No se debe duplicar el flujo financiero en dos backends sin una decision tecnica y pruebas.
- La API cloud de Hostinger y la sincronizacion durable no estan listas para ventas reales. El plan compartido debe admitir la API HTTPS elegida; MariaDB queda detras de ella.

### Resultado inicial de viabilidad

- La distribucion revisada de [Node.js for Mobile Apps](https://github.com/nodejs-mobile/nodejs-mobile/releases) ofrece binarios Android para Node 18.20.4, mientras este repositorio usa `better-sqlite3` 13, que declara Node `>=22`. No es una integracion directa: requeriria un runtime movil mas nuevo o una compilacion Android/NDK del runtime y del addon SQLite.
- Un servidor nativo Android puede integrarse con Capacitor, pero debe ejecutarse como servicio de primer plano con tipo y permisos adecuados para el `targetSdk` 35 de la APK, mostrar su notificacion y probarse en dispositivos reales frente a suspension y ahorro de bateria. Consulta la [guia oficial de servicios de primer plano de Android](https://developer.android.com/develop/background-work/services/fgs/declare).
- **Siguiente prueba:** comparar ambos caminos con un servidor de salud LAN y persistencia SQLite minima; no mover pedidos ni pagos hasta validar arranque, conexion desde otra APK, ausencia de Internet, suspension/reanudacion y recuperacion.

### Plan por etapas

1. **Prueba de viabilidad Android:** comparar runtime Node movil y servicio nativo, exponer salud/conexion en la LAN y probar persistencia minima sin WAN, con suspension/reanudacion.
2. **Nodo local autoritativo:** portar o integrar el backend de forma segura en Android; SQLite del anfitrion conserva las transacciones. Conectar dos APK cliente por Wi-Fi y probar pedidos, caja, eventos, reinicio y respaldos.
3. **Plazas y revocacion:** vincular cada instalacion a una de las cuatro plazas, emitir credenciales propias por dispositivo y hacer que el nodo local aplique revocaciones en la LAN. El secreto de plaza no se usa como token de cada llamada.
4. **Sincronizacion cloud:** guardar cada evento en la outbox dentro de la misma transaccion local, enviarlo por lotes HTTPS con reintentos e idempotencia, guardar ACK/cursor y procesarlo en la API de Hostinger/MariaDB.
5. **Pruebas de fallo:** cortar/restaurar Internet y Wi-Fi, reiniciar o cerrar el anfitrion, probar duplicados, revocaciones, conflictos, bateria/segundo plano y restauracion del respaldo antes de usarlo con datos reales.

Para el primer MVP se acordo un solo anfitrion designado y sin eleccion automatica de lider. Si el anfitrion deja de estar disponible, las demas APK deben dejar claro que no pueden confirmar escrituras. La promocion automatica de otro dispositivo requeriria replicacion y proteccion contra dos lideres escribiendo a la vez; queda fuera del MVP.

## Requisitos para desarrollo

- Node.js compatible con Vite 8.
- npm.
- Para compilar y abrir Android: Android Studio, Android SDK y las herramientas de compilacion requeridas por Capacitor.

## Iniciar el sistema localmente

Desde la raiz del repositorio:

```bash
npm install
npm run dev:full
```

Por defecto, la interfaz de desarrollo queda en `http://localhost:8443` y la API local en `http://localhost:3456`. Puedes verificar la API en `http://localhost:3456/api/health`.

Si prefieres iniciar cada servicio por separado, ejecuta `npm run api` en una terminal y `npm run dev` en otra.

### Comandos utiles

```bash
npm run test:db
npm run build
npm run db:migrate:dry-run -- --db local-data/resto-pos.sqlite --dry-run
```

- `test:db`: ejecuta pruebas de migracion, conciliacion y pagos sobre bases temporales.
- `build`: genera el frontend de produccion en `dist/`.
- `db:migrate:dry-run`: si ya existe la base local, revisa las migraciones sobre una copia temporal; no modifica la base indicada.

La base de desarrollo se guarda en `local-data/resto-pos.sqlite`. Ese directorio esta excluido de Git: no contiene el codigo fuente y no debe subirse al repositorio. Antes de migrar una base con datos reales, crea y valida un respaldo restaurable.

## Publicacion temporal en Hostinger

Se puede publicar una **vista previa estatica** del frontend, pero algunas pantallas no tendran datos ni operaciones sin una API accesible. Esto no convierte por si solo al POS en un sistema operativo completo en la nube:

1. Genera los archivos con `npm run build`.
2. Publica el contenido de `dist/` en un subdominio de pruebas, sin reemplazar la landing de ventas existente.
3. Configura la reescritura de rutas de una SPA para que las rutas de la aplicacion vuelvan a `index.html`.
4. No ingreses ventas reales ni expongas la API local a Internet para esta vista previa.

El plan compartido reportado ofrece MariaDB y HTTPS, mientras que el backend operativo sigue usando SQLite local. La captura de hPanel permitió iniciar una API cloud Node.js separada, pero por ahora solo tiene endpoints de salud: aún no autentica dispositivos ni procesa sincronizaciones. MariaDB no reemplaza la SQLite local, y el navegador o la APK no deben conectarse directamente a ella. Antes de datos reales hacen falta aislamiento de clientes, permisos, respaldos, auditoría y configuración segura.

### API cloud Node.js: prueba inicial

El esquema MariaDB inicial está en [schema.mysql.sql](cloud-api/schema.mysql.sql). Importalo una vez en la base Hostinger vacía y seleccionada desde phpMyAdmin. El archivo crea tablas, no la base ni usuarios, y no incluye datos/secretos de clientes. Prepara tenancy, dispositivos, sync y snapshots POS; la API actual aún no usa esas tablas ni sincroniza operaciones. `CREATE TABLE IF NOT EXISTS` no sustituye futuras migraciones versionadas.

El servicio aislado `cloud-api/` es el punto de partida para crear la App Node.js de Hostinger. Puede desplegarse antes de crear MariaDB: `GET /api/health` confirma liveness y `GET /api/ready` devuelve HTTP 503 hasta que exista una conexion configurada. No recibe ni sincroniza datos POS.

Para ejecutarlo localmente, configura `PORT` (opcional, predeterminado `3000`). Cuando MariaDB este creada, agrega `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_PORT` (opcional, predeterminado `3306`) y, si el proveedor exige TLS, `DB_SSL=true`. No guardes credenciales en el repositorio ni en la APK. En hPanel se recomienda elegir `cloud-api/` como raiz de la app y usar `npm install`/`npm start`. Si la app se configura con la raiz `./` y Hostinger solicita `server.js` como archivo de entrada, el wrapper de la raiz inicia el mismo servicio cloud. Las variables de DB se cargan mediante la configuracion protegida de la app.

Esta primera version solo valida runtime y conectividad. Antes de enlazar la APK hacen falta autenticacion y revocacion de dispositivos, aislamiento por tenant, migraciones MariaDB, contrato de eventos, bandeja Inbox/ACK idempotente y la outbox transaccional del nodo local. No usarla con datos de ventas ni presentarla como sincronizacion ya operativa.

Mientras se prepara esa API cloud, la opcion recomendada para probar el flujo completo es ejecutar el backend en un PC o mini-PC del restaurante y conectar los equipos de prueba por la misma LAN. No publiques el servidor operativo actual directamente en Internet: la autorizacion de dispositivos y la arquitectura cloud siguen pendientes.

## Compilar la aplicacion Android

La APK se puede compilar mas adelante desde los mismos archivos del frontend:

```bash
npm run cap:build:android
npm run cap:android
```

El primer comando construye la web y sincroniza los recursos con el proyecto Android; el segundo abre Android Studio. Desde Android Studio se puede generar un APK de prueba o firmado.

**Importante:** compilar la APK no crea ni publica el backend. Antes de usarla en un telefono, configura una URL de API alcanzable desde ese dispositivo: por ejemplo, la IP LAN del nodo (`http://192.168.1.25:3456/api`) para pruebas locales, o una URL HTTPS cuando exista una API cloud segura. `127.0.0.1` dentro del telefono apunta al propio telefono, no al PC del restaurante.

## Documentacion del proyecto

- [Auditoria inicial del repositorio](docs/00-auditoria-repositorio.md)
- [Requisitos funcionales](docs/01-requisitos-funcionales.md)
- [Requisitos no funcionales](docs/02-requisitos-no-funcionales.md)
- [Historias de usuario](docs/03-historias-de-usuario.md)
- [Reglas de negocio](docs/04-reglas-de-negocio.md)
- [Criterios de aceptacion](docs/05-criterios-de-aceptacion.md)
- [Arquitectura propuesta](docs/06-arquitectura.md)
- [Diagrama de componentes](docs/07-diagrama-componentes.md)
- [Diagrama de despliegue](docs/08-diagrama-despliegue.md)
- [Decisiones tecnicas](docs/09-decisiones-tecnicas.md)
- [Modelo de datos](docs/10-modelo-datos.md)
- [Maquinas de estados](docs/11-maquinas-estados.md)
