@echo off
setlocal
cd /d "%~dp0"
py -3 -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>nul
if errorlevel 1 goto python
py -3 run.py %*
goto finish
:python
python -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>nul
if errorlevel 1 goto missing
python run.py %*
goto finish
:missing
echo Python 3.11 or newer is required. See README.md.
pause
exit /b 1
:finish
set "taskboard_exit=%errorlevel%"
if not "%taskboard_exit%"=="0" pause
exit /b %taskboard_exit%
