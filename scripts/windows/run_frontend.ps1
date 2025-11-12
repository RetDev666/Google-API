$ErrorActionPreference = 'Stop'
Set-Location -Path "$PSScriptRoot\..\..\frontend"

Write-Host "Frontend запускається..." -ForegroundColor Cyan
Write-Host ""

# Перевірка наявності API ключа Google Maps
$envFile = ".env"
$apiKeyFromEnv = $env:VITE_GMAPS_API_KEY
$apiKeyFromFile = $null

if (Test-Path $envFile) {
    $envContent = Get-Content $envFile -Raw
    if ($envContent -match "VITE_GMAPS_API_KEY\s*=\s*(.+)") {
        $apiKeyFromFile = $matches[1].Trim()
    }
}

if (-not $apiKeyFromEnv -and -not $apiKeyFromFile) {
    Write-Host "⚠️  УВАГА: Google Maps API ключ не знайдено!" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Карти не працюватимуть без API ключа." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Щоб налаштувати:" -ForegroundColor Cyan
    Write-Host "1. Створіть файл frontend/.env з рядком:" -ForegroundColor White
    Write-Host "   VITE_GMAPS_API_KEY=ваш_api_ключ" -ForegroundColor Gray
    Write-Host ""
    Write-Host "2. Або встановіть змінну середовища:" -ForegroundColor White
    Write-Host "   `$env:VITE_GMAPS_API_KEY = 'ваш_api_ключ'" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Детальні інструкції: docs/GOOGLE_MAPS_SETUP.md" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Продовжую запуск без API ключа..." -ForegroundColor Yellow
    Write-Host ""
} else {
    Write-Host "✅ Google Maps API ключ знайдено" -ForegroundColor Green
    Write-Host ""
}

# Установка зависимостей, если их нет
if (-not (Test-Path "node_modules")) {
    Write-Host "Встановлення залежностей frontend..." -ForegroundColor Yellow
    if (Test-Path package-lock.json) {
        npm ci --no-audit --no-fund
    } else {
        npm install --no-audit --no-fund
    }
}

Write-Host "Запуск dev сервера на http://localhost:3000" -ForegroundColor Green
Write-Host ""

npm run dev


