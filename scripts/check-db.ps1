#Requires -Version 5.1
<#
.SYNOPSIS
  Verify Docker Desktop and the neurocart-db PostgreSQL container.
.DESCRIPTION
  Starts Docker if needed, starts neurocart-db without recreating it,
  and checks that PostgreSQL accepts connections on 127.0.0.1:5434.
  Does not print credentials, drop volumes, or modify database data.
#>
[CmdletBinding()]
param(
  [int]$TimeoutSeconds = 90
)

$ErrorActionPreference = "Stop"
$ContainerName = "neurocart-db"
$Port = 5434
$RepoRoot = Split-Path -Parent $PSScriptRoot
$EnvFile = Join-Path $RepoRoot "frontend\.env.local"

function Write-Status([string]$Level, [string]$Message) {
  $color = switch ($Level) {
    "ok" { "Green" }
    "warn" { "Yellow" }
    default { "Red" }
  }
  Write-Host ("[{0}] {1}" -f $Level.ToUpper(), $Message) -ForegroundColor $color
}

function Test-PortOpen {
  try {
    $client = [System.Net.Sockets.TcpClient]::new()
    $task = $client.ConnectAsync("127.0.0.1", $Port)
    $completed = $task.Wait([TimeSpan]::FromSeconds(2))
    $ok = $completed -and $client.Connected
    $client.Close()
    return $ok
  } catch {
    return $false
  }
}

$dockerExe = @(
  "${env:ProgramFiles}\Docker\Docker\Docker Desktop.exe",
  "${env:ProgramFiles(x86)}\Docker\Docker\Docker Desktop.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Status "error" "Docker CLI is not on PATH."
  exit 1
}

docker info 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  if (-not $dockerExe) {
    Write-Status "error" "Docker Desktop is not installed or the daemon is not running."
    exit 1
  }
  Write-Status "warn" "Starting Docker Desktop..."
  Start-Process -FilePath $dockerExe | Out-Null
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  do {
    Start-Sleep -Seconds 3
    docker info 2>$null | Out-Null
  } while ($LASTEXITCODE -ne 0 -and (Get-Date) -lt $deadline)
  if ($LASTEXITCODE -ne 0) {
    Write-Status "error" "Docker daemon did not become ready within ${TimeoutSeconds}s."
    exit 1
  }
}
Write-Status "ok" "Docker daemon is running."

$inspect = docker inspect $ContainerName 2>$null
if ($LASTEXITCODE -ne 0) {
  Write-Status "error" "Container '$ContainerName' was not found. Do not recreate it from this script."
  exit 1
}

$running = docker inspect -f "{{.State.Running}}" $ContainerName 2>$null
if ($running -ne "true") {
  Write-Status "warn" "Starting existing container '$ContainerName'..."
  docker start $ContainerName | Out-Null
  if ($LASTEXITCODE -ne 0) {
    Write-Status "error" "Failed to start '$ContainerName'."
    exit 1
  }
}

$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
do {
  $ready = docker exec $ContainerName pg_isready -U neurocart -d neurocart 2>$null
  $pgOk = ($LASTEXITCODE -eq 0)
  $portOk = Test-PortOpen
  if ($pgOk -and $portOk) { break }
  Start-Sleep -Seconds 2
} while ((Get-Date) -lt $deadline)

if (-not $pgOk) {
  Write-Status "error" "PostgreSQL inside '$ContainerName' is not ready."
  exit 1
}
if (-not $portOk) {
  Write-Status "error" "Port 127.0.0.1:${Port} is not accepting connections."
  exit 1
}

Write-Status "ok" "PostgreSQL is ready on 127.0.0.1:${Port} (container $ContainerName)."

if (Test-Path -LiteralPath $EnvFile) {
  $hasUrl = Select-String -LiteralPath $EnvFile -Pattern '^DATABASE_URL=' -Quiet
  if ($hasUrl) {
    Write-Status "ok" "frontend/.env.local contains DATABASE_URL (value not printed)."
  } else {
    Write-Status "warn" "frontend/.env.local exists but DATABASE_URL is missing."
  }
} else {
  Write-Status "warn" "frontend/.env.local was not found. Copy frontend/.env.example before running the app."
}

Write-Host "Volume neurocart_data was not modified."
exit 0
