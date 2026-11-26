@echo off
title SpatialDJ-Studio Server
cd /d "%~dp0"

if not exist "node_modules" (
    echo Installazione pacchetti in corso...
    call npm install
)

echo Avvio di SpatialDJ-Studio...
start "" http://localhost:5173
call npm run dev -- --host

pause
