@echo off
chcp 65001 >nul
title JARVIS
cd /d "%~dp0"
if not exist "scripts\mulai.mjs" (
  echo.
  echo   Ekstrak dulu berkas zip-nya: klik kanan, lalu "Extract All".
  echo   Setelah itu buka "Mulai JARVIS" dari folder hasil ekstrak.
  echo.
  pause
  exit /b 1
)
node --version >nul 2>nul
if errorlevel 1 (
  echo.
  echo   JARVIS perlu Node.js. Pasang versi LTS dari halaman yang terbuka,
  echo   lalu buka "Mulai JARVIS" lagi.
  echo.
  start "" "https://nodejs.org/id/download"
  pause
  exit /b 1
)
node "scripts\mulai.mjs"
pause
