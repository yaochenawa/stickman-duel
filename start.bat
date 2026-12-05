@echo off
title Stickman Duel 3D
cd /d "%~dp0"
echo ========================================
echo      Stickman Duel 3D
echo ========================================
echo.
echo  Cleaning port 8080 ...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8080" ^| findstr "LISTENING"') do (
  if not "%%a"=="0" (
    echo  Killing PID %%a on port 8080 ...
    taskkill /F /PID %%a >nul 2>&1
  )
)
timeout /t 1 /nobreak >nul
echo  Port 8080 is free.
echo.
echo  Starting server...
echo  Open in browser:  http://localhost:8080
echo  LAN players visit: http://YOUR-IP:8080
echo.
echo  Press Ctrl+C to stop the server.
echo ========================================
node server.js
pause
