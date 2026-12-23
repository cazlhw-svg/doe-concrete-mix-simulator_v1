@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js LTS, or open dist\index.html directly.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  echo dist\index.html is missing. Run "npm run build" first.
  pause
  exit /b 1
)
if exist "%~dp0Launch-DOE-Simulator.vbs" (
  wscript.exe //nologo "%~dp0Launch-DOE-Simulator.vbs"
) else (
  start "" /b node "%~dp0launch-server.mjs"
)
exit /b 0
