@echo off
cd /d "%~dp0"
runtime\node.exe src\main.js stop
timeout /t 3 >nul
