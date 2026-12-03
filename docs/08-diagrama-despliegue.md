# Fase 2 - Diagrama de despliegue

Estado: propuesta basada en el hosting reportado por el usuario. Confirmar las capacidades efectivas del plan antes de desplegar.

```mermaid
flowchart TB
  subgraph REST["Restaurante / red local"]
    TABLET1["Tablet o PC\nApp única / rol de sesión"]
    TABLET2["Otro dispositivo autorizado\nApp única / rol de sesión"]
    NODE["PC o mini-PC encendida\nAPI local Node/Express"]
    SQLITE[("SQLite local\nWAL + backups")]
    PENDING["Outbox de sincronización"]
    TABLET1 <-->|"Wi-Fi/LAN, HTTP local + SSE"| NODE
    TABLET2 <-->|"Wi-Fi/LAN, HTTP local + SSE"| NODE
    NODE --> SQLITE
    NODE --> PENDING
  end

  subgraph INTERNET["Internet / HTTPS"]
    DNS["Dominio del producto\nHTTPS"]
    SITE["Sitio de venta"]
    CLOUDAPI["API cloud\nPHP en hosting compartido\n(o Node tras verificar soporte)"]
    MARIADB[("MariaDB 10.5\npor API únicamente")]
    ADMIN["Operador del producto\nemite N secretos/plazas"]
    CUSTOMER["Cuenta administradora\ndel restaurante"]
    DNS --> SITE
    DNS --> CLOUDAPI
    CLOUDAPI <--> MARIADB
    ADMIN -->|"aprovisionamiento seguro"| CLOUDAPI
    CUSTOMER -->|"API autenticada"| CLOUDAPI
  end

  PENDING -->|"HTTPS saliente; envío por lotes/ACK"| CLOUDAPI
  CLOUDAPI -->|"cambios autorizados/cursor"| PENDING
```

## Topología y controles

- Cada restaurante tiene un nodo local operativo que escucha en la LAN y mantiene su archivo SQLite local.
- Tablets no acceden directamente a MariaDB ni se conectan entre sí para cambiar estado operativo.
- El nodo local inicia la sincronización HTTPS saliente, evitando exponer el puerto SQLite/API local a Internet.
- El sitio de venta y la API se separan por subdominio/configuración. La DB se accede con usuario de mínimo privilegio y secretos fuera del webroot.
- El informe del hosting confirma MariaDB 10.5 y HTTPS, pero no muestra una aplicación Node configurada. La API cloud PHP es la alternativa inicial compatible con hosting compartido; si se habilita Node persistente, revisar la decisión en `09-decisiones-tecnicas.md`.
- Los backups del nodo local y del hosting se mantienen independientes y se prueban mediante restauración.
