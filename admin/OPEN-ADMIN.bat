@echo off
chcp 65001 >nul
setlocal
set "ROOT=%~dp0.."
set "URL=http://localhost:3000/admin"

echo ==========================================
echo       HIEUSPORT - MO TRANG QUAN TRI
echo ==========================================

REM Kiem tra xem may chu HIEUSPORT da chay chua
curl.exe -fsS http://localhost:3000/api/health >nul 2>nul
if errorlevel 1 (
    echo May chu chua chay. Dang khoi dong HIEUSPORT...
    start "HIEUSPORT Server" /min cmd /c ""%ROOT%\START-HIEUSPORT.bat""

    set /a COUNT=0
    :WAIT_SERVER
    timeout /t 1 /nobreak >nul
    curl.exe -fsS http://localhost:3000/api/health >nul 2>nul
    if not errorlevel 1 goto OPEN_PAGE
    set /a COUNT+=1
    if %COUNT% GEQ 30 goto SERVER_ERROR
    goto WAIT_SERVER
)

:OPEN_PAGE
echo Dang mo trang Admin tren trinh duyet...
start "" "%URL%"
exit /b 0

:SERVER_ERROR
echo Khong the khoi dong may chu sau 30 giay.
echo Hay kiem tra Node.js va file START-HIEUSPORT.bat trong thu muc chinh.
pause
exit /b 1
