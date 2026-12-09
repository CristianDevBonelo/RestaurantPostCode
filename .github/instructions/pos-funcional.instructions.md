---
description: "Use when modifying POS domain logic, orders, tables, kitchen, billing, settings persistence, tablet flows, local backend, SQLite schema, or realtime synchronization. Read this before making any functional change to the restaurant system."
applyTo: "src/**/*.{ts,tsx},server/**/*.{js,mjs,cjs},docs/**/*.md"
---
# POS Funcional Offline First

- El objetivo aprobado es que una de las instalaciones Android licenciadas sea el nodo principal local y autoridad de escritura SQLite; las otras instalaciones se conectan por la LAN. El servidor actual sigue ejecutandose como proceso Node/Express separado: no asumir que ya existe un servidor dentro de la APK.
- Todo estado funcional debe persistirse primero en la SQLite del nodo local autoritativo. Ningun cliente secundario confirma escrituras en una base aislada.
- El sistema debe ser offline-first. Si falla la red o un cliente secundario, el nodo principal local debe seguir operando.
- El pedido es la entidad central del dominio. Mesas, cocina, caja, tablet y reportes leen o actualizan pedidos; no deben inventar estados paralelos fuera del backend local.
- Debe existir separacion entre estado operativo de cocina y estado de cobro. Cocina mueve el pedido entre abierto, en preparacion, listo y entregado. Caja define si el pedido esta en progreso, por cobrar o pagado/cerrado.
- Los clientes secundarios como tablet y cocina no deben comunicarse entre si de forma directa. Deben sincronizarse a traves del backend local y eventos en tiempo real.
- La UI actual debe mantenerse intacta salvo cambios minimos estrictamente necesarios. La logica nueva debe integrarse por hooks, providers, endpoints y persistencia.
- La configuracion operativa como IVA, servicio, cobro fijo, nombre del restaurante, impresion y reglas de cierre debe guardarse en SQLite y aplicarse a pedidos nuevos.
- Los pedidos creados desde tablet deben entrar al mismo flujo de pedidos activos del POS principal y reflejarse en cocina, mesas y caja sin adaptadores visuales separados.
- Las cuentas adicionales o divisiones de cuenta deben modelarse como entidades reales del backend, no como estado efimero exclusivo del frontend.
- Los cambios entre modulos deben propagarse en tiempo real desde el backend local. Si se cambia la tecnologia de sincronizacion, mantener el contrato event-driven.
- Los valores monetarios deben mantenerse en COP con formato local y redondeo consistente en backend.
- Antes de tocar frontend funcional, verificar si el cambio realmente pertenece al dominio, API o persistencia. Priorizar la raiz del problema.