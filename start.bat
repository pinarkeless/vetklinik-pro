@echo off
chcp 65001 > nul
title VetKlinik Pro - Veteriner Klinik Yönetim Sistemi
cd /d "%~dp0"
echo VetKlinik Pro sunucusu başlatılıyor...
start "" "http://localhost:8080"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8080
pause
