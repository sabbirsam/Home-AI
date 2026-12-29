@echo off
cd /d "%~dp0"
if not exist "runtime\node.exe" (echo The file runtime\node.exe is missing. Copy the whole folder again. & pause & exit /b 1)
runtime\node.exe src\main.js start
if errorlevel 1 (pause & exit /b 1)
start "" http://localhost:8787
timeout /t 6 >nul
