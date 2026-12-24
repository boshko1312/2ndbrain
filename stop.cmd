@echo off
rem Stops Second Brain, whether it runs in a window or hidden in the background.
rem It finds the program answering on Second Brain's port (4317, or SECONDBRAIN_PORT), and the process number saved
rem at start, and stops each one only if it really is Second Brain: node running server.js. Nothing else is touched.
set "PIDFILE=%~dp0..\2ndbrain-record\server.pid"
set "PORT=4317"
if not "%SECONDBRAIN_PORT%"=="" set "PORT=%SECONDBRAIN_PORT%"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ids = @(); try { $ids += (Get-NetTCPConnection -LocalPort %PORT% -State Listen -ErrorAction Stop).OwningProcess } catch {}; try { $ids += [int](Get-Content -LiteralPath '%PIDFILE%' -TotalCount 1 -ErrorAction Stop) } catch {}; $n = 0; foreach ($id in ($ids | Select-Object -Unique)) { $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $id) -ErrorAction SilentlyContinue; if ($p -and $p.Name -eq 'node.exe' -and $p.CommandLine -match 'server\.js') { Stop-Process -Id $id -Force; $n++ } }; if ($n) { 'Second Brain stopped.' } else { 'Second Brain was not running.' }"
del "%PIDFILE%" >nul 2>nul
if "%1"=="" pause
