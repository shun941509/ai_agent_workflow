@echo off
setlocal
cd /d "%~dp0"
py -3 -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>nul
if errorlevel 1 goto python
py -3 -X utf8 run.py --open %*
goto finish
:python
python -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>nul
if errorlevel 1 goto missing
python -X utf8 run.py --open %*
goto finish
:missing
echo Python 3.11 or newer is required. See README.md.
pause
exit /b 1
:finish
set "result=%errorlevel%"
if not "%result%"=="0" pause
exit /b %result%
