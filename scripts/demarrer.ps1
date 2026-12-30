<#
Démarre la console sur cet ordinateur seulement (127.0.0.1) et ouvre la page.
  powershell -ExecutionPolicy Bypass -File scripts\demarrer.ps1 [-Port 3000] [-SansNavigateur]
#>
param([int]$Port = 3000, [switch]$SansNavigateur)
. (Join-Path $PSScriptRoot 'commun.ps1')
$ProgressPreference = 'SilentlyContinue'

function Arret($message) { Write-Host $message -ForegroundColor Red; exit 1 }

function Ouvrir($port) {
    if (-not $SansNavigateur) { Start-Process "http://127.0.0.1:$port" }
}

function Lancer-Pnpm {
    & corepack pnpm '--config.node-linker=hoisted' '--config.confirm-modules-purge=false' @args
    if ($LASTEXITCODE -ne 0) { Arret 'La préparation a échoué. Le détail est affiché au-dessus.' }
}

$dejaLancee = Lire-Console
if ($dejaLancee) {
    Write-Host "La console est déjà démarrée : http://127.0.0.1:$($dejaLancee.Port)"
    Ouvrir $dejaLancee.Port
    exit 0
}

# Node 24 ou plus.
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Arret 'Node.js est absent. Installez la version 24 depuis https://nodejs.org puis recommencez.'
}
$version = (& node --version).TrimStart('v')
if ([int]$version.Split('.')[0] -lt 24) {
    Arret "Node.js $version est trop ancien. Installez la version 24 depuis https://nodejs.org"
}

$ecoute = New-Object Net.Sockets.TcpClient
try { $ecoute.Connect('127.0.0.1', $Port); $pris = $true } catch { $pris = $false } finally { $ecoute.Close() }
if ($pris) { Arret "Le port $Port est déjà pris. Essayez : demarrer.ps1 -Port $($Port + 1)" }

# Construire si la console ne l'est pas, ou si un fichier a changé depuis.
$autonome = Join-Path $application '.next/standalone/apps/console'
$serveur = Join-Path $autonome 'server.js'
$sources = @('apps/console/src', 'apps/console/migrations', 'packages', 'pnpm-lock.yaml', 'apps/console/package.json', 'apps/console/next.config.ts') |
    ForEach-Object { Join-Path $racine $_ } |
    ForEach-Object { Get-ChildItem $_ -Recurse -File -ErrorAction SilentlyContinue } |
    Where-Object { $_.FullName -notmatch '[\\/]node_modules[\\/]' }
$recente = ($sources | Measure-Object -Property LastWriteTimeUtc -Maximum).Maximum
if (-not (Test-Path $serveur) -or (Get-Item $serveur).LastWriteTimeUtc -lt $recente) {
    Write-Host 'Préparation de la console. Cela prend quelques minutes la première fois.'
    $env:COREPACK_ENABLE_DOWNLOAD_PROMPT = '0'
    $env:NEXT_TELEMETRY_DISABLED = '1'
    Push-Location $racine
    try {
        Lancer-Pnpm install --frozen-lockfile
        Lancer-Pnpm --filter console build
    } finally { Pop-Location }
}
$styles = Join-Path $autonome '.next/static'
if (Test-Path $styles) { Remove-Item $styles -Recurse -Force }
Copy-Item (Join-Path $application '.next/static') $styles -Recurse

New-Item -ItemType Directory -Force $donnees | Out-Null
$journal = Join-Path $donnees 'console.log'
$erreurs = Join-Path $donnees 'console-erreurs.log'
$env:NODE_ENV = 'production'
$env:HOSTNAME = '127.0.0.1'
$env:PORT = "$Port"
$env:DONNEES_DIR = $donnees
$env:NEXT_TELEMETRY_DISABLED = '1'
Remove-Item Env:ORIGINE_CONSOLE -ErrorAction SilentlyContinue

$processus = Start-Process -FilePath (Get-Command node).Source -ArgumentList 'server.js' `
    -WorkingDirectory $autonome -RedirectStandardOutput $journal -RedirectStandardError $erreurs `
    -WindowStyle Hidden -PassThru
Set-Content $fichierProcessus @($processus.Id, $processus.StartTime.ToUniversalTime().Ticks, $Port)

$prete = $false
for ($i = 0; $i -lt 60 -and -not $prete -and -not $processus.HasExited; $i++) {
    try {
        Invoke-WebRequest "http://127.0.0.1:$Port/connexion" -UseBasicParsing -TimeoutSec 5 | Out-Null
        $prete = $true
    } catch { Start-Sleep -Milliseconds 500 }
}
if (-not $prete) {
    if (-not $processus.HasExited) { Stop-Process -Id $processus.Id -Force }
    Remove-Item $fichierProcessus
    Get-Content $erreurs -Tail 20 -Encoding UTF8 -ErrorAction SilentlyContinue
    Arret 'La console n''a pas démarré.'
}

# Au premier démarrage, le serveur écrit un code : on le montre ici.
$code = Select-String -Path $journal -Pattern '([A-Z0-9]{4}-){3}[A-Z0-9]{4}' -Encoding UTF8 | Select-Object -Last 1
if ($code) { Write-Host "Premier démarrage. Votre code : $($code.Matches[0].Value)" -ForegroundColor Yellow }
Write-Host "La console est démarrée : http://127.0.0.1:$Port"
Write-Host 'Pour l''arrêter : scripts\arreter.ps1'
Ouvrir $Port
exit 0
