$ErrorActionPreference = 'Stop'
Set-Location -Path "$PSScriptRoot\..\..\processing"

# Установка переменных окружения, если они не заданы
if (-not $env:DATABASE_URL) { $env:DATABASE_URL = "postgresql+asyncpg://tms:tms@localhost:5432/tms" }
if (-not $env:REDIS_URL) { $env:REDIS_URL = "redis://localhost:6379/0" }
if (-not $env:SPEED_LIMIT_KMH) { $env:SPEED_LIMIT_KMH = "90" }
if (-not $env:GEOFENCE_REFRESH_SEC) { $env:GEOFENCE_REFRESH_SEC = "60" }

Write-Host "Processing worker запускається..." -ForegroundColor Cyan
Write-Host "  DATABASE_URL: $env:DATABASE_URL" -ForegroundColor Gray
Write-Host "  REDIS_URL: $env:REDIS_URL" -ForegroundColor Gray
Write-Host ""

# Создание venv только если его нет
if (-not (Test-Path ".venv")) {
    Write-Host "Створення venv для processing..." -ForegroundColor Yellow
    python -m venv .venv
    & .\.venv\Scripts\pip.exe install --upgrade pip
    Write-Host "Встановлення залежностей..." -ForegroundColor Yellow
    & .\.venv\Scripts\pip.exe install -r requirements.txt
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] Не вдалося встановити залежності!" -ForegroundColor Red
        Write-Host "Можливо, потрібно встановити Microsoft Visual C++ Build Tools" -ForegroundColor Yellow
        Write-Host "https://visualstudio.microsoft.com/visual-cpp-build-tools/" -ForegroundColor Yellow
        exit 1
    }
}

if (-not (Test-Path ".venv\Scripts\python.exe")) {
    Write-Host "[ERROR] venv не знайдено! Запустіть скрипт знову." -ForegroundColor Red
    exit 1
}

& .\.venv\Scripts\python.exe -m app.worker


