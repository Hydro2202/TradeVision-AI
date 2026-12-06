@echo off
title TradeVision AI
cd /d "%~dp0"
if not exist node_modules call npm install
call npm run build
start "" http://localhost:3001
call npm start
pause
