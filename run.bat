@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
set "BIN_DIR=%SCRIPT_DIR%bin"
set "BIN_PATH=%BIN_DIR%\rustleaf-windows-x64.exe"
set "DOWNLOAD_URL=https://github.com/minwell09/rustleaf/releases/latest/download/rustleaf-windows-x64.exe"

if "%~1"=="--dev" (
    echo ^>^>^> Chay RustLeaf tu ma nguon ^(dev mode^)...
    cd /d "%SCRIPT_DIR%"
    if not exist node_modules call npm install
    call npm run tauri dev
    exit /b %errorlevel%
)

if "%~1"=="--update" (
    if exist "%BIN_PATH%" del /f /q "%BIN_PATH%"
)

if not exist "%BIN_PATH%" (
    if not exist "%BIN_DIR%" mkdir "%BIN_DIR%"
    echo ^>^>^> Dang tai ban portable RustLeaf cho Windows ^(chi tai 1 lan, khong can cai dat hay bien dich^)...
    powershell -NoProfile -Command "Invoke-WebRequest -Uri '%DOWNLOAD_URL%' -OutFile '%BIN_PATH%'"
    if errorlevel 1 (
        echo Loi khi tai RustLeaf tu GitHub Releases.
        pause
        exit /b 1
    )
)

start "" "%BIN_PATH%" %*
