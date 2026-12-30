<#
Arrête la console lancée par demarrer.ps1, et elle seule.
  powershell -ExecutionPolicy Bypass -File scripts\arreter.ps1
#>
. (Join-Path $PSScriptRoot 'commun.ps1')

$console = Lire-Console
if ($console) {
    Stop-Process -Id $console.Processus.Id -Force
    $console.Processus.WaitForExit(10000) | Out-Null
    Write-Host 'La console est arrêtée.'
} else {
    Write-Host 'La console n''est pas démarrée par ce script. Rien n''a été arrêté.'
}
Remove-Item $fichierProcessus -ErrorAction SilentlyContinue
exit 0
