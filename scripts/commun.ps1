# Ce que partagent demarrer.ps1 et arreter.ps1 (Windows PowerShell 5.1 ou plus).
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent $PSScriptRoot
$application = Join-Path $racine 'apps/console'
$donnees = if ($env:DONNEES_DIR) {
    $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($env:DONNEES_DIR)
} else {
    Join-Path $application 'donnees'
}
$fichierProcessus = Join-Path $donnees 'console.pid'

# Le processus lancé par demarrer.ps1, ou rien. Le numéro seul ne suffit pas :
# Windows le redonne à d'autres programmes. On compare aussi l'heure de départ.
function Lire-Console {
    if (-not (Test-Path $fichierProcessus)) { return $null }
    $lignes = @(Get-Content $fichierProcessus)
    if ($lignes.Count -lt 3) { return $null }
    $processus = Get-Process -Id ([int]$lignes[0]) -ErrorAction SilentlyContinue
    if (-not $processus) { return $null }
    # Marge de 2 secondes : certains systèmes arrondissent l'heure de départ.
    $ecart = $processus.StartTime.ToUniversalTime().Ticks - [long]$lignes[1]
    if ([Math]::Abs($ecart) -gt 20000000) { return $null }
    return New-Object PSObject -Property @{ Processus = $processus; Port = [int]$lignes[2] }
}
