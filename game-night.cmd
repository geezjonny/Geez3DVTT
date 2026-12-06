@echo off
rem Game night: updates the code, then opens the GM page, OBS and Discord.
cd /d "%~dp0"
where git >nul 2>nul && if exist .git git pull --ff-only
start "" "https://geezjonny.github.io/Geez3DVTT/gm.html"
set "OBS=%ProgramFiles%\obs-studio\bin\64bit"
tasklist | find /i "obs64.exe" >nul || if exist "%OBS%\obs64.exe" start "" /d "%OBS%" "%OBS%\obs64.exe"
if exist "%LOCALAPPDATA%\Discord\Update.exe" (start "" "%LOCALAPPDATA%\Discord\Update.exe" --processStart Discord.exe) else start "" "https://discord.com/app"
