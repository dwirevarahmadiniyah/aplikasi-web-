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
  echo  Memasang paket untuk pertama kali, tunggu sebentar...
  call npm install
  if errorlevel 1 (
    echo  Pemasangan gagal. Kirim tangkapan layar jendela ini ke asisten.
    pause
    exit /b 1
  )
)
echo  Aplikasi dibuka di browser: http://localhost:5173
echo  Untuk berhenti: tutup jendela ini atau tekan Ctrl + C.
echo.
call npm run dev -- --open
pause
