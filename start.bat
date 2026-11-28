@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 未检测到 Node.js，无法启动本地服务器。
  echo 请直接访问线上地址：https://auroral9.github.io/ap3-lighting/
  pause
  exit /b 1
)
node server.js
pause
