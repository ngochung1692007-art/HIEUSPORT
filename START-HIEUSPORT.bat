@echo off
chcp 65001 >nul
cd /d "%~dp0"
title HIEUSPORT LOCAL SERVER
where node >nul 2>nul
if errorlevel 1 (
  echo Khong tim thay Node.js.
  echo Vui long cai Node.js LTS tai https://nodejs.org/ roi mo lai file nay.
  pause
  exit /b 1
)
echo ==========================================
echo       HIEUSPORT - LOCAL DEVELOPMENT
 echo ==========================================
echo Website : http://localhost:3000
echo Admin   : http://localhost:3000/admin
echo.
echo Giu cua so nay mo trong khi su dung website.
echo Nhan Ctrl+C de dung may chu.
echo ==========================================
node server.js
pause
