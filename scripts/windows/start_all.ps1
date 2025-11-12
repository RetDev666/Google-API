# Script to start project without Docker
$ErrorActionPreference = 'Stop'

$ProjectRoot = "$PSScriptRoot\..\.."
Set-Location -Path $ProjectRoot

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Starting Transport Monitoring System" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check dependencies
Write-Host "Checking dependencies..." -ForegroundColor Yellow

# Check Python
try {
    $pythonVersion = python --version 2>&1
    Write-Host "[OK] Python: $pythonVersion" -ForegroundColor Green
} catch {
    Write-Host "[ERROR] Python not found! Install Python 3.11+" -ForegroundColor Red
    exit 1
}

# Check Node.js
try {
    $nodeVersion = node --version 2>&1
    Write-Host "[OK] Node.js: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "[ERROR] Node.js not found! Install Node.js 20+" -ForegroundColor Red
    exit 1
}

# Check PostgreSQL (optional, warning only)
try {
    $pgVersion = psql --version 2>&1
    Write-Host "[OK] PostgreSQL: $pgVersion" -ForegroundColor Green
} catch {
    Write-Host "[WARN] PostgreSQL not found in PATH. Make sure PostgreSQL is running." -ForegroundColor Yellow
}

# Check Redis (optional)
try {
    $redisVersion = redis-cli --version 2>&1
    Write-Host "[OK] Redis: $redisVersion" -ForegroundColor Green
} catch {
    Write-Host "[WARN] Redis not found in PATH. Make sure Redis is running." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Preparing components..." -ForegroundColor Yellow

# Prepare backend
Write-Host "  - Backend..." -ForegroundColor Cyan
if (-not (Test-Path "$ProjectRoot\backend\.venv")) {
    Write-Host "    Creating venv for backend..." -ForegroundColor Gray
    & "$PSScriptRoot\create_venv_backend.ps1"
} else {
    Write-Host "    [OK] Backend venv exists" -ForegroundColor Gray
}

# Prepare processing
Write-Host "  - Processing..." -ForegroundColor Cyan
if (-not (Test-Path "$ProjectRoot\processing\.venv")) {
    Write-Host "    Creating venv for processing..." -ForegroundColor Gray
    Set-Location -Path "$ProjectRoot\processing"
    python -m venv .venv
    & .\.venv\Scripts\pip.exe install --upgrade pip
    & .\.venv\Scripts\pip.exe install -r requirements.txt
    Set-Location -Path $ProjectRoot
} else {
    Write-Host "    [OK] Processing venv exists" -ForegroundColor Gray
}

# Prepare frontend
Write-Host "  - Frontend..." -ForegroundColor Cyan
if (-not (Test-Path "$ProjectRoot\frontend\node_modules")) {
    Write-Host "    Installing frontend dependencies..." -ForegroundColor Gray
    Set-Location -Path "$ProjectRoot\frontend"
    npm install --no-audit --no-fund
    Set-Location -Path $ProjectRoot
} else {
    Write-Host "    [OK] Frontend dependencies installed" -ForegroundColor Gray
}

Write-Host ""
Write-Host "Starting services..." -ForegroundColor Yellow
Write-Host ""

# Start Backend in new window
Write-Host "  -> Backend starting on http://localhost:8080" -ForegroundColor Green
$backendScript = "$PSScriptRoot\run_backend.ps1"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ProjectRoot'; & '$backendScript'"

# Small delay before starting next service
Start-Sleep -Seconds 3

# Start Processing in new window
Write-Host "  -> Processing worker starting..." -ForegroundColor Green
$processingScript = "$PSScriptRoot\run_processing.ps1"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ProjectRoot'; & '$processingScript'"

# Small delay before starting next service
Start-Sleep -Seconds 2

# Start Frontend in new window
Write-Host "  -> Frontend starting on http://localhost:3000" -ForegroundColor Green
$frontendScript = "$PSScriptRoot\run_frontend.ps1"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ProjectRoot'; & '$frontendScript'"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  All services started!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Available URLs:" -ForegroundColor Yellow
Write-Host "  * Frontend:     http://localhost:3000" -ForegroundColor White
Write-Host "  * Backend API:  http://localhost:8080/api/docs" -ForegroundColor White
Write-Host "  * Health check: http://localhost:8080/health" -ForegroundColor White
Write-Host ""
Write-Host "To stop services, close the PowerShell windows." -ForegroundColor Gray
Write-Host ""
