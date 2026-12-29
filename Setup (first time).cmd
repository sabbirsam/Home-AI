@echo off
cd /d "%~dp0"
echo Windows asks for your permission now.
powershell -NoProfile -Command "Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"%~dp0setup.ps1\"'"
choice /c YN /m "Start Home AI by itself when you sign in to Windows"
if errorlevel 2 (runtime\node.exe src\main.js autostart off) else (runtime\node.exe src\main.js autostart on)
pause
