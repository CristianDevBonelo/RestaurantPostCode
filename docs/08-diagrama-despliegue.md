# Fase 2 - Diagrama de despliegue

Estado: arquitectura objetivo. El usuario eligio una de las cuatro instalaciones Android como nodo local; esta topologia aun no esta implementada. Confirmar las capacidades efectivas del hosting antes de desplegar la nube.

```mermaid
flowchart TB
  subgraph REST["Restaurante / Wi-Fi local (puede no tener Internet)"]
    HOST["Una de las 4 APK Android\nAnfitrión designado\nServicio API local"]
    CLIENTS["Otras APK autorizadas\nUna app, roles por sesión"]
    ROUTER["Wi-Fi / LAN"]
    SQLITE[("SQLite autoritativa del anfitrión\nWAL + backups")]
    PENDING["Outbox local pendiente"]
    CLIENTS <-->|"HTTP local + SSE"| ROUTER
    HOST <-->|"API LAN"| ROUTER
    HOST --> SQLITE
    HOST --> PENDING
  end

  subgraph INTERNET["Internet / HTTPS"]
    DNS["Dominio del producto\nHTTPS"]
    SITE["Sitio de venta"]
    CLOUDAPI["API cloud\nNode.js en Hostinger\n(prueba de viabilidad iniciada)"]
    MARIADB[("MariaDB 10.5\npor API únicamente")]
    ADMIN["Operador del producto\nemite N secretos/plazas"]
    CUSTOMER["Cuenta administradora\ndel restaurante"]
    DNS --> SITE
    DNS --> CLOUDAPI
    CLOUDAPI <--> MARIADB
    ADMIN -->|"aprovisionamiento seguro"| CLOUDAPI
    CUSTOMER -->|"API autenticada"| CLOUDAPI
  end

  PENDING -->|"HTTPS saliente; envío por lotes/ACK cuando regresa Internet"| CLOUDAPI
  CLOUDAPI -->|"cambios autorizados/cursor"| PENDING
```

## Topología y controles

- El anfitrión es una de las cuatro instalaciones licenciadas; debe mantenerse disponible y conectado a la Wi-Fi local. Las otras instalaciones no acceden a SQLite directamente.
- Si falla Internet pero sigue la Wi-Fi, las operaciones permanecen en la SQLite del anfitrión y la outbox se sincroniza después. Sin anfitrión o sin LAN no se confirman cambios compartidos.
- El MVP acordado usa un solo anfitrión designado y sin elección automática; si deja de estar disponible, los clientes no confirman escrituras hasta su recuperación o una reasignación manual segura.
- La aplicación actual todavía ejecuta Node/Express en un proceso local separado; el servicio servidor dentro de Android y la detección del anfitrión están pendientes de prueba e implementación.
- El nodo local inicia la sincronización HTTPS saliente, evitando exponer el puerto SQLite/API local a Internet.
- El sitio de venta y la API se separan por subdominio/configuración. La DB se accede con usuario de mínimo privilegio y secretos fuera del webroot.
- La captura de hPanel muestra la opcion para crear una App web Node.js. El servicio cloud inicial valida salud y conectividad MariaDB; falta desplegarlo y probar runtime, conexion, limites y reinicios en el plan.
- La API cloud aun no recibe operaciones POS. No habilitar sincronizacion de ventas hasta implementar identidad de dispositivo, tenant, migraciones y protocolo outbox/ACK.
- Los backups del nodo local y del hosting se mantienen independientes y se prueban mediante restauración.
