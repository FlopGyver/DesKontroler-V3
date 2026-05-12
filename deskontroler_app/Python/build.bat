@echo off
setlocal
cd /d "%~dp0"

echo DesKontroler Bridge — Build EXE
echo ================================

:: Installer PyInstaller si absent
pip show pyinstaller >nul 2>&1 || pip install pyinstaller

:: Nettoyer les builds précédents
if exist build   rmdir /s /q build
if exist dist    rmdir /s /q dist
if exist deskontroler_bridge.spec del /q deskontroler_bridge.spec

:: Compiler
pyinstaller ^
  --onefile ^
  --noconsole ^
  --name deskontroler_bridge ^
  --add-data "get_bt_battery.ps1;." ^
  --collect-all cuesdk ^
  --collect-all comtypes ^
  --hidden-import pycaw.pycaw ^
  --hidden-import psutil ^
  deskontroler_bridge.py

if errorlevel 1 (
    echo.
    echo ERREUR : la compilation a echoue.
    pause
    exit /b 1
)

:: Copier config.ini à côté de l'exe (s'il n'existe pas déjà dans dist/)
if not exist dist\config.ini copy config.ini dist\config.ini

echo.
echo Build termine !
echo EXE  : %~dp0dist\deskontroler_bridge.exe
echo Pour installer au démarrage, lancez install_startup.ps1 en tant qu'admin.
echo.
pause
