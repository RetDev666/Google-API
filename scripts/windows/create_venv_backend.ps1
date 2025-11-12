$ErrorActionPreference = 'Stop'
Set-Location -Path "$PSScriptRoot\..\..\backend"
try {
  py -3.11 -m venv .venv
} catch {
  python -m venv .venv
}
& .\.venv\Scripts\pip.exe install --upgrade pip
& .\.venv\Scripts\pip.exe install -r requirements.txt
Write-Host "Backend venv created and dependencies installed."

