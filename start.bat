@echo off
title Heartbeat the Game
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is missing. Install it from https://nodejs.org and start again. & pause & exit /b 1)
if not exist node_modules call npm install --no-fund --no-audit || (pause & exit /b 1)
if not exist dist\index.html call npx vite build || (pause & exit /b 1)
node server\index.mjs %*
if errorlevel 1 pause
