@echo off
rem Stops Second Brain, whether it runs in a window or hidden in the background.
set "PIDFILE=%~dp0..\2ndbrain-record\server.pid"
if not exist "%PIDFILE%" (
  echo Second Brain does not seem to be running.
  goto :end
)
set /p PID=<"%PIDFILE%"
tasklist /FI "PID eq %PID%" 2>nul | find /I "node.exe" >nul
if errorlevel 1 (
  echo Second Brain was not running.
) else (
  taskkill /PID %PID% /F >nul 2>nul
  echo Second Brain stopped.
)
del "%PIDFILE%" >nul 2>nul
:end
if "%1"=="" pause
