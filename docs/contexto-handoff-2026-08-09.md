# Contexto de handoff - 2026-08-09

## Objetivo general del trabajo realizado

Este proyecto evoluciono desde una maqueta o sistema visual a una base funcional de POS offline-first para restaurante, con backend local, persistencia SQLite, clientes separados por rol y sincronizacion en tiempo real.

Los focos principales trabajados hasta ahora fueron:

- completar el flujo funcional del cliente de mesero
- extraer clientes standalone para mesero y cocina
- reducir recargas completas innecesarias en la sincronizacion SSE
- enriquecer los eventos operativos emitidos por el backend
- dejar el repositorio inicializado localmente para posterior publicacion

## Arquitectura actual

### Stack principal

- React 19 + React DOM 19
- Vite 8
- TypeScript 5.7
- Tailwind CSS v4
- Express local para API
- SQLite local como fuente de verdad

### Principio operativo

La maquina principal local actua como nodo central. El estado funcional persiste primero en SQLite y luego se propaga por SSE a los clientes secundarios. Mesero, cocina y POS no deben sincronizarse directamente entre si; todos pasan por el backend local.

### Clientes actuales

- POS principal
- cliente de mesero standalone
- cliente de cocina standalone
- flujo publico QR

## Archivos y modulos clave

### Frontend

- `src/screens/MobileWaiterScreen.tsx`: pantalla funcional del cliente de mesero, tanto embebido como standalone, incluyendo flujo publico QR
- `src/waiter.tsx`: provider y operaciones del dominio de mesero, con suscripciones SSE filtradas
- `src/operations.tsx`: provider operativo del POS/cocina con refresh parcial por scopes
- `src/operations-api.ts`: utilidades del cliente de operaciones y suscripcion a SSE con filtros
- `src/terminal-id.ts`: identidad por terminal para POS, mesero y cocina
- `src/WaiterApp.tsx`: shell standalone de mesero
- `src/KitchenApp.tsx`: shell standalone de cocina
- `src/waiter-main.tsx`: entrypoint standalone de mesero
- `src/kitchen-main.tsx`: entrypoint standalone de cocina
- `waiter.html`: entrada HTML de mesero
- `kitchen.html`: entrada HTML de cocina

### Backend

- `server/index.js`: API local, dominio principal, autenticacion, rutas waiter, persistencia SQLite y emision de eventos SSE

## Lo que ya se hizo

### 1. Cliente de mesero funcional

Se reconstruyo y valido el flujo del cliente de mesero con datos reales. Quedo operando sobre el provider compartido y ya soporta:

- visualizacion de mesas
- visualizacion de pedidos activos
- alertas de servicio
- transferencia de mesa
- split de cuenta visual y operativo
- estado de cocina en el flujo del mesero
- acceso publico por QR

### 2. Cliente standalone de mesero

Se separo el cliente de mesero en una app propia con entrypoint independiente, manteniendo el mismo backend y el mismo contrato funcional.

### 3. Cliente standalone de cocina

Se creo la app standalone de cocina siguiendo la misma estrategia del cliente de mesero, con shell y entrypoint independientes.

### 4. Sincronizacion SSE mas fina

Antes, cambios operativos provocaban recargas demasiado amplias. Se mejoro esto en dos niveles:

- el backend ahora emite metadata mas rica por evento
- los providers del frontend reaccionan por scopes y cliente, en vez de recargar todo

### 5. Filtro por cliente, actor y terminal

La suscripcion de eventos ya contempla filtros como:

- `client`
- `actor`
- `terminalId`
- `scopes`
- `tableId`
- `orderId`

Esto permite aislar mejor los efectos de cada accion sobre POS, cocina y mesero.

### 6. Refresh parcial en POS y cocina

`src/operations.tsx` dejo de depender de recargas globales por cada evento. Ahora refresca slices puntuales segun el alcance del evento, por ejemplo:

- mesas
- pedidos activos
- mesas QR
- alertas
- pedido seleccionado

### 7. Metadata mas detallada en backend

En `server/index.js` se reforzo la emision de eventos con metadata operativa mas fina, especialmente sobre flujos waiter, ordenes y mesas.

### 8. Validaciones funcionales realizadas

Se hicieron validaciones reales del cliente de mesero con sesion de Julia Mesera y datos operativos existentes. Durante esa validacion se confirmo visualmente:

- 4 mesas visibles
- 7 pedidos activos
- 1 alerta abierta
- modal de transferencia sobre Mesa 07
- UI de split sobre Pedido #157
- estado de cocina visible en el flujo de mesero

### 9. Validaciones tecnicas realizadas

Se confirmo en distintos momentos del trabajo:

- `npm run build` pasando varias veces
- `node --check server/index.js` pasando tras cambios en backend
- errores limpios en archivos funcionales tocados

### 10. Git local preparado

Se dejo el repositorio inicializado localmente con estos hitos:

- repo `git` inicializado
- rama `main`
- commit inicial creado
- identidad local configurada con el correo `cristianbonelorios@hotmail.com`
- remoto cambiado a SSH hacia `git@github.com:CristianDevBonelo/SistemaRestaurante.git`

Estado conocido del commit:

- commit: `057d331 feat: bootstrap offline restaurant system`

## Lo que quedo pendiente

### 1. Push a GitHub

El push no se completo. HTTPS devolvia `Repository not found` y por eso se cambio el remoto a SSH.

Situacion actual:

- la clave SSH local ya fue creada en esta maquina
- GitHub ya fue agregado a `known_hosts`
- falta registrar la clave publica en la cuenta GitHub para que el push por SSH funcione

Clave publica generada en esta maquina:

```text
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIJNS81w45ioLOJbvwFj5y5PQQ9w5rF7pSP8PrSgpwByK cristianbonelorios@hotmail.com
```

Pasos pendientes para ese frente:

1. agregar la clave SSH en GitHub
2. probar `ssh -T git@github.com`
3. ejecutar `git push -u origin main`

### 2. Refinar aun mas la sincronizacion SSE

Aunque ya se redujo mucho el ancho de recarga, todavia queda margen para afinar el comportamiento usando mas `tableId` y `orderId`, evitando algunos refresh parciales que aun son mas amplios de lo ideal.

### 3. Generalizar metadata fina a mas flujos POS

La mejora de metadata ya cubre bien los flujos waiter-heavy y varias rutas de mesas/pedidos, pero todavia falta extender ese mismo nivel de granularidad a otros flujos generales del POS para que toda la plataforma opere con el mismo contrato fino.

### 4. Push o migracion a otra maquina

El usuario decidio no seguir con GitHub desde esta maquina y pasar el proyecto por ZIP a otra. Por eso el siguiente contexto operativo debe asumir una de dos rutas:

- continuar en esta misma maquina con la clave SSH ya creada
- mover el proyecto por ZIP y retomar Git/GitHub en la otra maquina

## Estado exacto recomendado al retomar

Si el trabajo se retoma luego en esta misma base, el orden sugerido es:

1. decidir si se continuara en esta maquina o en la otra maquina
2. si se sigue aqui, completar el alta de la clave SSH en GitHub y hacer el push
3. si se sigue en funcionalidad, revisar `server/index.js`, `src/operations.tsx` y `src/operations-api.ts` para continuar con granularidad de eventos
4. validar de nuevo `waiter.html` y `kitchen.html` sobre backend local activo
5. extender la misma estrategia de eventos finos a mas rutas del POS general

## Comandos utiles para retomar

### Instalar y levantar frontend

```powershell
pnpm install
pnpm dev
```

### Levantar API local

```powershell
node server/index.js
```

### Build de validacion

```powershell
npm run build
```

### Revisar remoto Git actual

```powershell
git remote -v
```

### Probar autenticacion SSH con GitHub

```powershell
ssh -T git@github.com
```

### Hacer push si SSH ya esta autorizado

```powershell
git push -u origin main
```

## Riesgos o notas operativas

- si el proyecto se mueve por ZIP y se quiere conservar historial Git, el ZIP debe incluir la carpeta `.git`
- si no se incluye `.git`, el codigo se conserva pero no el historial local ni la configuracion del remoto
- el backend local y SQLite son el centro del sistema; cualquier trabajo nuevo debe seguir priorizando persistencia y contrato de eventos antes de tocar UI
- la UI actual ya fue preservada durante la funcionalizacion; cambios futuros deberian continuar con ese criterio

## Resumen ejecutivo

El proyecto ya no esta solo en etapa visual. Quedo una base funcional importante del POS offline-first con backend local, SQLite, cliente de mesero operativo, cliente de cocina separado, eventos SSE filtrados y refresh parcial por scopes. Lo principal que falta es terminar la publicacion remota en GitHub y seguir afinando la granularidad total del contrato de eventos para el resto de flujos del POS.