@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale Node.js 22 ou superior em https://nodejs.org/ e tente novamente. & pause & exit /b 1)
powershell -NoProfile -Command "$s=Read-Host 'Cole a chave privada da SerpApi e pressione Enter' -AsSecureString; $env:SERPAPI_KEY=[System.Net.NetworkCredential]::new('', $s).Password; if($env:SERPAPI_KEY){Start-Process powershell -ArgumentList '-NoProfile -Command Start-Sleep 2; Start-Process http://127.0.0.1:8732' -WindowStyle Hidden; node server.mjs}"
pause
