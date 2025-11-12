$ErrorActionPreference = 'Stop'
Set-Location -Path "$PSScriptRoot\..\..\backend"

# Установка переменных окружения, если они не заданы
if (-not $env:DATABASE_URL) { $env:DATABASE_URL = "postgresql+asyncpg://tms:tms@localhost:5432/tms" }
if (-not $env:REDIS_URL) { $env:REDIS_URL = "redis://localhost:6379/0" }
if (-not $env:JWT_SECRET) { $env:JWT_SECRET = "dev-secret" }
if (-not $env:JWT_ALG) { $env:JWT_ALG = "HS256" }
if (-not $env:ADMIN_USER) { $env:ADMIN_USER = "admin" }
if (-not $env:ADMIN_PASS) { $env:ADMIN_PASS = "admin" }

Write-Host "Backend запускається..." -ForegroundColor Cyan
Write-Host "  DATABASE_URL: $env:DATABASE_URL" -ForegroundColor Gray
Write-Host "  REDIS_URL: $env:REDIS_URL" -ForegroundColor Gray
Write-Host ""

if (-not (Test-Path ".venv")) {
    Write-Host "Помилка: venv не знайдено! Запустіть create_venv_backend.ps1 спочатку." -ForegroundColor Red
    exit 1
}

& .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8080


