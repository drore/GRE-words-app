@echo off
REM GRE Words Application Setup Script for Windows (Batch)

echo.
echo ================================
echo  GRE Words Application Setup
echo ================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed. Please install Node.js first.
    echo          Download from: https://nodejs.org/
    exit /b 1
)

for /f "tokens=*" %%i in ('node --version 2^>nul') do set NODE_VERSION=%%i
echo [OK] Node.js is installed: %NODE_VERSION%

REM Check if MySQL is running
echo.
echo Checking MySQL service...
sc query MySQL >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    echo [OK] MySQL service is installed
    sc query MySQL | find "RUNNING" >nul
    if %ERRORLEVEL% EQU 0 (
        echo [OK] MySQL service is running
    ) else (
        echo [WARNING] MySQL service is installed but not running
        echo           To start: net start MySQL
        echo           Or use Services app (services.msc^)
    )
) else (
    echo [WARNING] MySQL service not found. Please ensure MySQL is installed and running.
    echo           Download from: https://dev.mysql.com/downloads/mysql/
)

REM Save current directory
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

echo.
echo Installing frontend dependencies...
call npm install
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to install frontend dependencies
    exit /b 1
)

echo.
echo Installing backend dependencies...
cd backend
call npm install
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to install backend dependencies
    exit /b 1
)

echo.
echo Creating uploads directory...
if not exist "uploads" (
    mkdir "uploads"
    echo [OK] Created uploads directory
) else (
    echo [OK] Uploads directory already exists
)

echo.
echo Setting up environment configuration...
if not exist "config.env" (
    (
        echo DB_HOST=localhost
        echo DB_USER=root
        echo DB_PASSWORD=
        echo DB_NAME=gre_words
        echo PORT=5000
    ) > "config.env"
    echo [OK] Created config.env file. Please edit it with your MySQL credentials.
) else (
    echo [OK] config.env already exists.
)

REM Return to project root
cd /d "%SCRIPT_DIR%"

echo.
echo ================================
echo  Setup Complete!
echo ================================
echo.
echo Next steps:
echo 1. Edit backend\config.env with your MySQL credentials
echo 2. Start the backend: cd backend ^&^& npm run dev
echo 3. Start the frontend (in a new terminal^): npm start
echo 4. Open http://localhost:3000 in your browser
echo.
echo For detailed instructions, see README.md
echo.

pause
