param(
  [Parameter(Mandatory = $true)]
  [string]$TunnelName,

  [Parameter(Mandatory = $true)]
  [string]$Hostname,

  [string]$LocalApiUrl = 'http://127.0.0.1:3456'
)

$cloudflaredPath = @(
  'C:\Program Files (x86)\cloudflared\cloudflared.exe',
  'C:\Program Files\cloudflared\cloudflared.exe'
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $cloudflaredPath) {
  throw 'No se encontro cloudflared. Instala Cloudflare.cloudflared o ajusta la ruta del ejecutable.'
}

$cloudflaredDir = Join-Path $env:USERPROFILE '.cloudflared'
$configPath = Join-Path $cloudflaredDir 'config.yml'

if (-not (Test-Path $configPath)) {
  throw "No existe $configPath. Usa cloudflare-named-tunnel.example.yml y completa tunnel id, credentials-file y hostname antes de ejecutar este script."
}

$healthUrl = "$($LocalApiUrl.TrimEnd('/'))/api/health"

try {
  $null = Invoke-WebRequest -UseBasicParsing $healthUrl
} catch {
  throw "La API local no respondio en $healthUrl. Inicia primero 'npm run api'."
}

Write-Host "Validando tunnel '$TunnelName' para $Hostname" -ForegroundColor Cyan
& $cloudflaredPath tunnel info $TunnelName
if ($LASTEXITCODE -ne 0) {
  throw "No fue posible consultar el tunnel '$TunnelName'. Verifica que ya exista en Cloudflare."
}

Write-Host "Ejecutando tunnel nombrado hacia $LocalApiUrl" -ForegroundColor Green
& $cloudflaredPath tunnel --config $configPath run $TunnelName