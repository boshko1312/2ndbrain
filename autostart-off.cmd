@echo off
rem Undoes autostart-on.cmd and stops Second Brain.
del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\SecondBrain.vbs" >nul 2>nul
call "%~dp0stop.cmd" quiet
echo Second Brain no longer starts by itself.
pause
