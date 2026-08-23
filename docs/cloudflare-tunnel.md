# Cloudflare Tunnel para la API POS

Este proyecto ya puede consumir un backend remoto HTTPS desde la APK o desde web siempre que la URL termine en `/api` y responda `GET /api/health`.

## Estado actual verificado

- La API local responde en `http://127.0.0.1:3456`.
- `cloudflared` esta instalado en esta maquina en `C:\Program Files (x86)\cloudflared\cloudflared.exe`.
- La APK y las pantallas de acceso ya aceptan backend local o URL publica segura.
- Build movil por defecto actual: `https://semester-helpful-occupational-everywhere.trycloudflare.com/api` mediante `VITE_MENU_API_URL` en `.env.production`.

## Modo rapido: Quick Tunnel

Este modo sirve para exponer la API de inmediato, pero no garantiza la misma URL ni uptime estable.

1. Inicia la API local con `npm run api`.
2. En otra terminal ejecuta `./cloudflare-quick-tunnel.ps1`.
3. Cloudflare devolvera una URL como `https://algo.trycloudflare.com`.
4. En la APK o en el gate inicial configura la base como `https://algo.trycloudflare.com/api`.

Notas:

- El tunel publica el backend Node local. SQLite sigue siendo la fuente de verdad del nodo principal, manteniendo el modelo offline-first.
- Si cae Internet, el nodo local sigue operando; solo se pierde el acceso remoto.

## Modo estable: Named Tunnel con dominio propio

Usa este modo si quieres una URL fija como `https://api.cristianbonelo.com/api`.

Prerequisitos:

- Cuenta de Cloudflare.
- Dominio gestionado por Cloudflare.
- Sesion iniciada con permisos para crear tunnels y DNS.

Pasos sugeridos:

1. Autentica `cloudflared`:

```powershell
& 'C:\Program Files (x86)\cloudflared\cloudflared.exe' tunnel login
```

2. Crea el tunnel:

```powershell
& 'C:\Program Files (x86)\cloudflared\cloudflared.exe' tunnel create resto-pos-api
```

3. Crea la ruta DNS publica:

```powershell
& 'C:\Program Files (x86)\cloudflared\cloudflared.exe' tunnel route dns resto-pos-api api.cristianbonelo.com
```

4. Crea `%USERPROFILE%\.cloudflared\config.yml` con esta base:

```yaml
tunnel: REEMPLAZAR_CON_TUNNEL_ID
credentials-file: C:\Users\TU_USUARIO\.cloudflared\REEMPLAZAR_CON_TUNNEL_ID.json

ingress:
  - hostname: api.tu-dominio.com
    service: http://127.0.0.1:3456
  - service: http_status:404
```

Ejemplo aplicado para este proyecto:

```yaml
tunnel: REEMPLAZAR_CON_TUNNEL_ID
credentials-file: C:\Users\cbonelo\.cloudflared\REEMPLAZAR_CON_TUNNEL_ID.json

ingress:
  - hostname: api.cristianbonelo.com
    service: http://127.0.0.1:3456
  - service: http_status:404
```

Tambien puedes partir del archivo versionado [cloudflare-named-tunnel.example.yml](cloudflare-named-tunnel.example.yml) y copiarlo a `%USERPROFILE%\.cloudflared\config.yml`.

5. Prueba el tunnel:

```powershell
& 'C:\Program Files (x86)\cloudflared\cloudflared.exe' tunnel run resto-pos-api
```

O usa el helper del repo:

```powershell
./cloudflare-named-tunnel.ps1 -TunnelName resto-pos-api -Hostname api.cristianbonelo.com
```

6. Cuando ya funcione, instalalo como servicio de Windows:

```powershell
& 'C:\Program Files (x86)\cloudflared\cloudflared.exe' service install
```

7. En la APK configura la base remota como `https://api.tu-dominio.com/api`.

## Recomendacion operativa

- Local principal: `http://IP-DEL-PC:3456/api` dentro del restaurante.
- Remoto estable: `https://api.cristianbonelo.com/api` cuando se necesite operar desde fuera.
- Mantener la PC principal encendida porque el tunnel solo publica ese backend local; no reemplaza el nodo SQLite.

## Bloqueo actual para dominio fijo

Para dejar una URL fija real hoy mismo falta completar en esta maquina:

1. `cloudflared tunnel login`
2. `cloudflared tunnel create resto-pos-api`
3. `cloudflared tunnel route dns resto-pos-api api.cristianbonelo.com`
4. Guardar las credenciales generadas en `%USERPROFILE%\.cloudflared\`

Sin esos pasos de cuenta/dominio, el quick tunnel funciona pero seguira cambiando de URL.