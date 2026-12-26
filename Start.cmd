@echo off
cd /d "%~dp0"
if not exist node_modules call npm ci
set "PAGE=http://127.0.0.1:5328"
set "CHROME="
for %%P in ("%ProgramFiles%" "%ProgramFiles(x86)%" "%LocalAppData%") do if not defined CHROME if exist "%%~P\Google\Chrome\Application\chrome.exe" set "CHROME=%%~P\Google\Chrome\Application\chrome.exe"
rem Chrome takes the slow chip on laptops with two, whatever the page asks for. A running Chrome ignores the switch, so this one gets a profile of its own.
if defined CHROME start "" "%CHROME%" --force_high_performance_gpu --user-data-dir="%~dp0node_modules\.chrome" --no-first-run --no-default-browser-check %PAGE%
if not defined CHROME start "" %PAGE%
call npm run dev
