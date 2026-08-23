param(
  [string]$LocalApiUrl = 'http://127.0.0.1:3456'
)

$candidates = @(
  'C:\Program Files (x86)\cloudflared\cloudflared.exe',
  'C:\Program Files\cloudflared\cloudflared.exe'
)

$cloudflaredPath = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $cloudflaredPath) {
  throw 'No se encontro cloudflared. Instala el paquete Cloudflare.cloudflared o ajusta la ruta en cloudflare-quick-tunnel.ps1.'
}

$healthUrl = "$($LocalApiUrl.TrimEnd('/'))/api/health"

try {
  $healthResponse = Invoke-WebRequest -UseBasicParsing $healthUrl
  Write-Host "API local disponible en $healthUrl" -ForegroundColor Green
  Write-Host $healthResponse.Content
} catch {
  throw "La API local no respondio en $healthUrl. Inicia primero 'npm run api'."
}

Write-Host "Abriendo quick tunnel para $LocalApiUrl" -ForegroundColor Cyan
Write-Host 'Mantiene esta ventana abierta mientras necesites la URL publica.' -ForegroundColor Yellow

& $cloudflaredPath tunnel --url $LocalApiUrl