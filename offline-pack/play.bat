@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "site\index.html" (
  echo فایل‌های بازی پیدا نشد. اول کل فایل زیپ را Extract کنید.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
