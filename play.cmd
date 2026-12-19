@echo off
setlocal
cd /d "%~dp0"
if exist "VEYLUNE.html" goto play
where node.exe >nul 2>&1 || goto setup
if not exist "node_modules\vite\bin\vite.js" goto setup
call npm run offline
if errorlevel 1 goto failed
:play
start "" "%~dp0VEYLUNE.html"
exit /b 0
:setup
echo Please install Node.js and run npm ci --ignore-scripts in this directory.
echo See README.md for instructions.
:failed
pause
exit /b 1
