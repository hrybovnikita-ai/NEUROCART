#Requires -Version 5.1
<#
.SYNOPSIS
  Start NEUROCART local development: PostgreSQL, Python AI engine, Next.js frontend.
#>
[CmdletBinding()]
param(
  [int]$FrontendPort = 3000,
  [int]$AiPort = 8000
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$CheckDb = Join-Path $PSScriptRoot "check-db.ps1"
$Frontend = Join-Path $RepoRoot "frontend"
$AiEngine = Join-Path $RepoRoot "ai-engine"

function Write-Status([string]$Level, [string]$Message) {
  $color = switch ($Level) {
    "ok" { "Green" }
    "warn" { "Yellow" }
    default { "Red" }
  }
  Write-Host ("[{0}] {1}" -f $Level.ToUpper(), $Message) -ForegroundColor $color
}

if (-not (Test-Path -LiteralPath $CheckDb)) {
  Write-Status "error" "Missing $CheckDb"
  exit 1
}

& $CheckDb
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$python = @(
  $env:PYTHON,
  "python",
  "py"
) | Where-Object { $_ } | Select-Object -First 1

$aiCmd = "Set-Location -LiteralPath '$AiEngine'; & '$python' -m uvicorn main:app --host 127.0.0.1 --port $AiPort"
$feCmd = "Set-Location -LiteralPath '$Frontend'; npm run dev -- --port $FrontendPort"

Write-Status "ok" "Launching AI engine on 127.0.0.1:$AiPort"
Start-Process -FilePath "powershell.exe" -ArgumentList @(
  "-NoExit",
  "-NoProfile",
  "-Command",
  $aiCmd
) | Out-Null

Write-Status "ok" "Launching Next.js on http://localhost:$FrontendPort"
Start-Process -FilePath "powershell.exe" -ArgumentList @(
  "-NoExit",
  "-NoProfile",
  "-Command",
  $feCmd
) | Out-Null

Write-Host ""
Write-Host "NEUROCART development windows started."
Write-Host "  Dashboard:  http://localhost:$FrontendPort"
Write-Host "  AI engine:  http://127.0.0.1:$AiPort/docs"
Write-Host "  Database:   127.0.0.1:5434 (neurocart-db)"
Write-Host "Close the two PowerShell windows to stop the app processes."
exit 0
