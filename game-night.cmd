@echo off
rem Shares the pictures folder with the players and opens the GM page, OBS and Discord.
cd /d "%~dp0"
python --version >nul 2>nul && (python picserver.py %*) || (py -3 picserver.py %*)
if errorlevel 1 pause
