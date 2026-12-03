# Fase 2 - Diagrama de componentes

Estado: propuesta; los límites se revisan antes de implementar.

```mermaid
flowchart LR
  subgraph DEVICE["Dispositivo cliente: una app"]
    UI["React UI única"]
    ROLE["Navegación por sesión, rol y permisos"]
    CAP["Capacitor / PWA"]
    CACHE["IndexedDB: caché y borradores"]
    SW["Service Worker: recursos estáticos"]
    UI --> ROLE
    ROLE --> CAP
    CAP --> CACHE
    CAP --> SW
  end

  subgraph REST["Restaurante: LAN"]
    LOCALAPI["API local Node/Express"]
    AUTH["Login, RBAC y autorización de dispositivo"]
    DOMAIN["Casos de uso: mesas, pedidos, cocina, caja"]
    SQLITE[("SQLite local")]
    OUTBOX["Outbox durable + auditoría"]
    SSE["SSE local con reconexión/cursor"]
    LOCALAPI --> AUTH
    LOCALAPI --> DOMAIN
    DOMAIN --> SQLITE
    DOMAIN --> OUTBOX
    LOCALAPI --> SSE
  end

  subgraph HOST["Hosting Hostinger: HTTPS"]
    WEB["Sitio comercial"]
    API["API cloud única\nPHP compatible o Node si el plan lo confirma"]
    CLOUDDB[("MariaDB 10.5")]
    TENANT["Tenants, contratos,\nplazas y cuentas admin"]
    INBOX["Inbox idempotente\n+ datos sincronizados"]
    API --> TENANT
    API --> INBOX
    TENANT --> CLOUDDB
    INBOX --> CLOUDDB
    WEB -. separado por API/credenciales .-> API
  end

  CAP <-->|"REST local"| LOCALAPI
  LOCALAPI -->|"HTTPS saliente: lotes + ACK"| API
  API -->|"HTTPS: cambios por cursor"| LOCALAPI
  SSE -->|"eventos LAN"| CAP
```

## Límites importantes

- La UI muestra capacidades; APIs aplican permisos.
- SQLite es autoridad operativa local; MariaDB es autoridad de tenant/contrato y almacén cloud.
- La cola de IndexedDB guarda borradores, no reemplaza SQLite.
- El sitio comercial no accede directamente a tablas operativas; consume API autorizada.
- La única app incluye módulos para varios roles; no se emiten APK distintos por rol.
