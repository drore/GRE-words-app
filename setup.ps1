# GRE Words Application Setup Script for Windows (PowerShell)

Write-Host "==============================" -ForegroundColor Cyan
Write-Host " GRE Words Application Setup" -ForegroundColor Cyan
Write-Host "==============================" -ForegroundColor Cyan
Write-Host ""

# Check if Node.js is installed
try {
    $nodeVersion = node --version 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[OK] Node.js is installed: $nodeVersion" -ForegroundColor Green
    }
} catch {
    Write-Host "[ERROR] Node.js is not installed. Please install Node.js first." -ForegroundColor Red
    Write-Host "        Download from: https://nodejs.org/" -ForegroundColor Yellow
    exit 1
}

# Check if MySQL is running
Write-Host ""
Write-Host "Checking MySQL service..." -ForegroundColor Cyan
$mysqlService = Get-Service -Name "MySQL*" -ErrorAction SilentlyContinue

if ($mysqlService) {
    if ($mysqlService.Status -eq "Running") {
        Write-Host "[OK] MySQL service is running" -ForegroundColor Green
    } else {
        Write-Host "[WARNING] MySQL service is installed but not running" -ForegroundColor Yellow
        Write-Host "          To start: net start $($mysqlService.Name)" -ForegroundColor Yellow
        Write-Host "          Or use Services app (services.msc)" -ForegroundColor Yellow
    }
} else {
    Write-Host "[WARNING] MySQL service not found. Please ensure MySQL is installed and running." -ForegroundColor Yellow
    Write-Host "          Download from: https://dev.mysql.com/downloads/mysql/" -ForegroundColor Yellow
}

# Get script directory
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptDir

Write-Host ""
Write-Host "Installing frontend dependencies..." -ForegroundColor Cyan
npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to install frontend dependencies" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Installing backend dependencies..." -ForegroundColor Cyan
Set-Location "backend"
npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to install backend dependencies" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Creating uploads directory..." -ForegroundColor Cyan
if (-not (Test-Path "uploads")) {
    New-Item -ItemType Directory -Path "uploads" | Out-Null
    Write-Host "[OK] Created uploads directory" -ForegroundColor Green
} else {
    Write-Host "[OK] Uploads directory already exists" -ForegroundColor Green
}

Write-Host ""
Write-Host "Setting up environment configuration..." -ForegroundColor Cyan
$configPath = "config.env"

if (-not (Test-Path $configPath)) {
    $configContent = @"
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=gre_words
PORT=5000
"@
    Set-Content -Path $configPath -Value $configContent
    Write-Host "[OK] Created config.env file. Please edit it with your MySQL credentials." -ForegroundColor Green
} else {
    Write-Host "[OK] config.env already exists." -ForegroundColor Green
}

# Return to project root
Set-Location $scriptDir

Write-Host ""
Write-Host "==============================" -ForegroundColor Green
Write-Host " Setup Complete!" -ForegroundColor Green
Write-Host "==============================" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Edit backend\config.env with your MySQL credentials" -ForegroundColor White
Write-Host "2. Start the backend: cd backend; npm run dev" -ForegroundColor White
Write-Host "3. Start the frontend (in a new terminal): npm start" -ForegroundColor White
Write-Host "4. Open http://localhost:3000 in your browser" -ForegroundColor White
Write-Host ""
Write-Host "For detailed instructions, see README.md" -ForegroundColor Cyan
Write-Host ""
