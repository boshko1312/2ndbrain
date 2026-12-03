@echo off
rem Makes Second Brain start by itself, hidden, every time you sign in to Windows.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it with:  winget install OpenJS.NodeJS.LTS
  pause
  exit /b 1
)
call "%~dp0stop.cmd" quiet
set "VBS=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\SecondBrain.vbs"
> "%VBS%" echo CreateObject("WScript.Shell").Run "cmd /c cd /d ""%~dp0"" ^&^& node app\server.js", 0, False
wscript "%VBS%"
echo.
echo Second Brain now starts by itself, hidden, every time you sign in to Windows.
echo It is running now. Open http://localhost:4317
echo To stop it for now: stop.cmd     To undo this: autostart-off.cmd
start "" http://localhost:4317
pause
