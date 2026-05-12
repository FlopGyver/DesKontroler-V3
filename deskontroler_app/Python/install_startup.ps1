#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Installe deskontroler_bridge.exe en tant que tâche planifiée au démarrage Windows.
    Lance le service automatiquement à chaque connexion, avec élévation (accès audio).

.USAGE
    Clic-droit sur install_startup.ps1 → "Exécuter avec PowerShell (administrateur)"
    ou : powershell -ExecutionPolicy Bypass -File install_startup.ps1
#>

$TaskName   = 'DesKontrolerBridge'
$ScriptDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$ExePath    = Join-Path $ScriptDir 'dist\deskontroler_bridge.exe'
$WorkingDir = Join-Path $ScriptDir 'dist'

# ── Vérification ────────────────────────────────────────────────────────────
if (-not (Test-Path $ExePath)) {
    Write-Host "ERREUR : EXE introuvable : $ExePath" -ForegroundColor Red
    Write-Host "Lance build.bat d'abord." -ForegroundColor Yellow
    Read-Host "Appuie sur Entrée pour quitter"
    exit 1
}

# ── Supprimer l'ancienne tâche si elle existe ────────────────────────────────
$existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if ($existing) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Host "Ancienne tâche supprimée."
}

# ── Créer la nouvelle tâche ──────────────────────────────────────────────────
$action  = New-ScheduledTaskAction -Execute $ExePath -WorkingDirectory $WorkingDir
$trigger = New-ScheduledTaskTrigger -AtLogOn
$settings = New-ScheduledTaskSettingsSet `
    -ExecutionTimeLimit (New-TimeSpan -Hours 0) `
    -RestartCount 5 `
    -RestartInterval (New-TimeSpan -Minutes 1) `
    -StartWhenAvailable

# RunLevel Highest = élévation admin (nécessaire pour accéder aux sessions audio)
$principal = New-ScheduledTaskPrincipal `
    -UserId ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) `
    -LogonType Interactive `
    -RunLevel Highest

Register-ScheduledTask `
    -TaskName  $TaskName `
    -Action    $action `
    -Trigger   $trigger `
    -Settings  $settings `
    -Principal $principal `
    -Force | Out-Null

Write-Host ""
Write-Host "Tache installee : $TaskName" -ForegroundColor Green
Write-Host "  EXE      : $ExePath"
Write-Host "  Demarrage: A chaque connexion utilisateur"
Write-Host "  Niveau   : Eleve (administrateur)"
Write-Host ""

# Démarrer immédiatement sans attendre le prochain login
$start = Read-Host "Demarrer le bridge maintenant ? (O/n)"
if ($start -ne 'n' -and $start -ne 'N') {
    Start-ScheduledTask -TaskName $TaskName
    Start-Sleep -Seconds 2
    $state = (Get-ScheduledTask -TaskName $TaskName).State
    Write-Host "Etat actuel : $state" -ForegroundColor Cyan
}

Write-Host ""
Write-Host "Pour desinstaller : Unregister-ScheduledTask -TaskName '$TaskName' -Confirm:`$false"
Read-Host "Appuie sur Entrée pour quitter"
