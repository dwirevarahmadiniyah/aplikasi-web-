@echo off
chcp 65001 >nul
cd /d "%~dp0"
title DREAMIES MATH SQUAD
echo.
echo  ==== DREAMIES MATH SQUAD ====
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo  Node.js belum terpasang. Unduh dulu di https://nodejs.org lalu jalankan file ini lagi.
  pause
  exit /b 1
)
if not exist node_modules (
  echo  Memasang paket aplikasi untuk pertama kali, tunggu sebentar...
  call npm install
  if errorlevel 1 (
    echo  Pemasangan gagal. Kirim tangkapan layar jendela ini ke asisten.
    pause
    exit /b 1
  )
)

rem ---- Server Python untuk Asisten Belajar (apps\api) ----
if not exist apps\api\.venv (
  where py >nul 2>nul
  if errorlevel 1 (
    echo  Python belum terpasang, jadi Asisten Belajar tidak aktif. Aplikasi lain tetap berjalan.
    goto web
  )
  echo  Menyiapkan server Asisten Belajar untuk pertama kali, tunggu sebentar...
  py -3 -m venv apps\api\.venv
  apps\api\.venv\Scripts\python -m pip install -q -r apps\api\requirements.txt
)
if not exist apps\api\.env copy apps\api\.env.example apps\api\.env >nul
echo  Menjalankan server Asisten Belajar di jendela baru...
start "Server Asisten Belajar - jangan ditutup" /d "%~dp0apps\api" cmd /k ".venv\Scripts\python -m uvicorn main:app --port 8000"

:web
echo  Aplikasi dibuka di browser: http://localhost:5173
echo  Untuk berhenti: tutup jendela ini dan jendela server, atau tekan Ctrl + C.
echo.
call npm run dev -- --open
pause
