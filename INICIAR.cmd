@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale Node.js 22 ou superior. & pause & exit /b 1)
node server.mjs
pause
