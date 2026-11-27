@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it with:
  echo     winget install OpenJS.NodeJS.LTS
  echo Then close this window and run start.cmd again.
  pause
  exit /b 1
)
node app\server.js --open
pause
