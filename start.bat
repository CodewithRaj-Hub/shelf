@echo off
rem ===========================================================================
rem  Shelf - Windows launcher with preflight checks
rem
rem    start.bat              start on the port from .env (default 5180)
rem    start.bat 5200         start on a specific port
rem    start.bat --check      run the preflight checks and exit
rem    start.bat --help       show this help
rem
rem  Checks: Node 18+, project files, .env values, port free (and whether the
rem  program holding it is Shelf already), Google redirect port, model key.
rem  Honors PORT (environment) and SHELF_NO_BROWSER=1 (do not open a browser).
rem ===========================================================================
setlocal EnableExtensions EnableDelayedExpansion
title Shelf
cd /d "%~dp0"

set "EXITCODE=0"
set "MODE=run"
set "ARG_PORT="
set "FAILED="
set "WARNED="
set "DEFAULT_PORT=5180"
set "RUNPORT="
set "PORTSRC="
set "FILE_PORT="
set "OWNER_PID="
set "OWNER_NAME="
set "SHELF_RUNNING="
set "GOOGLE_ID="
set "GOOGLE_SECRET="
set "REDIRECT_URI="
set "SERVER_KEY="
set "DOUBLECLICK_LAUNCH="
echo "!CMDCMDLINE!"| findstr /i /c:"/c" >nul && set "DOUBLECLICK_LAUNCH=1"

rem ---- arguments -----------------------------------------------------------
:parse_args
if "%~1"=="" goto :args_done
if /i "%~1"=="--help" goto :usage
if /i "%~1"=="-h" goto :usage
if /i "%~1"=="/?" goto :usage
if /i "%~1"=="--check" set "MODE=check"
if /i "%~1"=="/check" set "MODE=check"
if /i "%~1"=="--check" goto :args_next
if /i "%~1"=="/check" goto :args_next
echo %~1| findstr /r /c:"^[1-9][0-9]*$" >nul
if errorlevel 1 goto :bad_arg
set "ARG_PORT=%~1"
:args_next
shift
goto :parse_args
:args_done

echo.
echo   Shelf - start
echo   =============
echo.

rem ---- 1. Node.js ----------------------------------------------------------
echo   Checking Node.js...
where node >nul 2>nul
if errorlevel 1 goto :no_node
set "NODE_VER="
set "NODE_PATH="
for /f "delims=" %%v in ('node -v 2^>nul') do set "NODE_VER=%%v"
for /f "delims=" %%p in ('where node 2^>nul') do if not defined NODE_PATH set "NODE_PATH=%%p"
set "NODE_MAJOR=!NODE_VER:~1!"
for /f "tokens=1 delims=." %%v in ("!NODE_MAJOR!") do set "NODE_MAJOR=%%v"
echo !NODE_MAJOR!| findstr /r "^[0-9][0-9]*$" >nul
if errorlevel 1 goto :no_node
if !NODE_MAJOR! LSS 18 goto :old_node
call :ok "Node !NODE_VER! - !NODE_PATH!"

rem ---- 2. project files ----------------------------------------------------
echo   Checking project files...
if not exist "server.mjs" goto :no_files
if not exist "server\env.mjs" goto :no_files
if not exist "index.html" goto :no_files
if not exist "src\app.js" goto :no_files
call :ok "server.mjs, index.html and src\ are present"

rem ---- 3. .env -------------------------------------------------------------
echo   Reading .env...
if not exist ".env" (
  call :warn "no .env - running on defaults; copy .env.example to .env to configure"
  goto :env_done
)
call :ok ".env found"
for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
  set "K=%%A"
  set "V=%%B"
  if not "!K:~0,1!"=="#" if not "!K!"=="" (
    set K=!K: =!
    set V=!V:"=!
    set V=!V: =!
    if /i "!K!"=="PORT" set "FILE_PORT=!V!"
    if /i "!K!"=="GOOGLE_CLIENT_ID" set "GOOGLE_ID=!V!"
    if /i "!K!"=="GOOGLE_CLIENT_SECRET" set "GOOGLE_SECRET=!V!"
    if /i "!K!"=="GOOGLE_REDIRECT_URI" set "REDIRECT_URI=!V!"
    if /i "!K!"=="OPENROUTER_API_KEY" set "SERVER_KEY=!V!"
    if /i "!K!"=="OPENAI_API_KEY" set "SERVER_KEY=!V!"
    if /i "!K!"=="ANTHROPIC_API_KEY" set "SERVER_KEY=!V!"
    if /i "!K!"=="XAI_API_KEY" set "SERVER_KEY=!V!"
  )
)
:env_done

rem ---- 4. choose the port --------------------------------------------------
rem Same precedence as server/env.mjs: argument, then PORT in the environment,
rem then PORT in .env, then the default. Invalid values fall through the way
rem the server would, so the port checked here is the port it will bind.
set "OS_PORT=%PORT%"
set "RUNPORT="
set "PORTSRC="
if defined ARG_PORT goto :port_from_arg
if defined OS_PORT goto :port_from_os
if defined FILE_PORT goto :port_from_env
goto :port_default

:port_from_arg
call :valid_port "!ARG_PORT!"
if errorlevel 1 goto :bad_arg_port
set "RUNPORT=!ARG_PORT!"
set "PORTSRC=command line"
goto :port_ready

:port_from_os
call :valid_port "!OS_PORT!"
if errorlevel 1 (
  call :warn "PORT=!OS_PORT! in the environment is not a valid port - using !DEFAULT_PORT!"
  set "RUNPORT=!DEFAULT_PORT!"
  set "PORTSRC=default"
  goto :port_ready
)
set "RUNPORT=!OS_PORT!"
set "PORTSRC=PORT environment variable"
goto :port_ready

:port_from_env
call :valid_port "!FILE_PORT!"
if errorlevel 1 (
  call :warn "PORT=!FILE_PORT! in .env is not a valid port - using !DEFAULT_PORT!"
  set "RUNPORT=!DEFAULT_PORT!"
  set "PORTSRC=default"
  goto :port_ready
)
set "RUNPORT=!FILE_PORT!"
set "PORTSRC=.env"
goto :port_ready

:port_default
set "RUNPORT=!DEFAULT_PORT!"
set "PORTSRC=default"

:port_ready

rem ---- 5. is the port free? -----------------------------------------------
echo   Checking port !RUNPORT!...
call :probe_port
if not defined OWNER_PID goto :port_free

set "OWNER_NAME="
for /f "tokens=1 delims=," %%N in ('tasklist /fi "PID eq !OWNER_PID!" /fo csv /nh 2^>nul') do if not defined OWNER_NAME set "OWNER_NAME=%%~N"
curl -s -f --max-time 2 --noproxy "*" "http://localhost:!RUNPORT!/" 2>nul | findstr /c:"Shelf" >nul
if not errorlevel 1 set "SHELF_RUNNING=1"
if defined SHELF_RUNNING goto :already_running

set "OWNER_DESC=PID !OWNER_PID!"
if not "!OWNER_NAME:.exe=!"=="!OWNER_NAME!" set "OWNER_DESC=!OWNER_NAME! (PID !OWNER_PID!)"
echo.
echo   Port !RUNPORT! is already taken by another program:
echo     !OWNER_DESC!
echo.
if /i "!MODE!"=="check" (
  call :fail "port !RUNPORT! is in use - try another one: start.bat 5200 --check"
  goto :summary
)
echo   [K] stop that program and start Shelf
echo   [N] use a different port
echo   [Q] quit
choice /c KNQ /n /m "   Choose K, N or Q: "
if errorlevel 3 goto :abort
if errorlevel 2 goto :pick_port
taskkill /f /pid !OWNER_PID! >nul 2>nul
if errorlevel 1 (
  call :fail "could not stop !OWNER_DESC! - it may need administrator rights"
  echo          Run start.bat as administrator, or start on another port: start.bat 5200
  goto :summary
)
timeout /t 1 /nobreak >nul
call :probe_port
if defined OWNER_PID (
  call :fail "port !RUNPORT! is still held by PID !OWNER_PID!"
  goto :summary
)
call :ok "port !RUNPORT! is free now"

goto :config

:port_free
call :ok "port !RUNPORT! is free (from !PORTSRC!)"
goto :config

:pick_port
echo.
set "NEW_PORT="
set /p "NEW_PORT=   Port to use (1-65535, empty to quit): "
if not defined NEW_PORT goto :abort
echo !NEW_PORT!| findstr /r "^[0-9][0-9]*$" >nul
if errorlevel 1 goto :pick_port_bad
if !NEW_PORT! LSS 1 goto :pick_port_bad
if !NEW_PORT! GTR 65535 goto :pick_port_bad
set "RUNPORT=!NEW_PORT!"
set "PORTSRC=prompt"
call :probe_port
if defined OWNER_PID (
  echo   Port !RUNPORT! is taken as well.
  goto :pick_port
)
call :ok "port !RUNPORT! is free"
goto :config

:pick_port_bad
echo   That is not a port number between 1 and 65535.
goto :pick_port

rem ---- 6. configuration summary -------------------------------------------
:config
echo   Checking configuration...
set "GOOGLE_OK="
if defined GOOGLE_ID if defined GOOGLE_SECRET set "GOOGLE_OK=1"
if defined GOOGLE_OK (
  call :ok "Google sign-in configured - Drive mode available"
) else (
  call :warn "Google sign-in not configured - Drive mode off, local folders still work"
)
if defined GOOGLE_OK if defined REDIRECT_URI (
  set "R_HOSTPORT=!REDIRECT_URI:*//=!"
  for /f "tokens=1 delims=/" %%r in ("!R_HOSTPORT!") do set "R_HOSTPORT=%%r"
  set "R_PORT="
  for /f "tokens=2 delims=:" %%r in ("!R_HOSTPORT!") do set "R_PORT=%%r"
  if defined R_PORT if not "!R_PORT!"=="!RUNPORT!" (
    call :warn "GOOGLE_REDIRECT_URI is for port !R_PORT!, this run uses !RUNPORT! - sign-in will fail"
    echo          Add http://localhost:!RUNPORT!/auth/google/callback to the Google client,
    echo          or start on port !R_PORT! instead.
  )
)
if defined SERVER_KEY (
  call :ok "a model API key is set in .env"
) else (
  if exist ".data\keys.json" (
    call :ok "a model API key was saved earlier in .data\keys.json"
  ) else (
    call :warn "no model key - paste one in Settings then Models, or AI summaries stay off"
  )
)

rem ---- 7. summary ---------------------------------------------------------
:summary
echo.
if defined FAILED (
  echo   Preflight found a problem - Shelf was not started.
  set "EXITCODE=1"
  goto :end
)
if defined WARNED (
  echo   Preflight passed with warnings - review the lines marked [warn].
) else (
  echo   Preflight passed.
)
if /i "!MODE!"=="check" (
  echo   --check mode: nothing was started.
  goto :end
)

rem ---- 8. start -----------------------------------------------------------
:start
echo.
echo   Starting Shelf on http://localhost:!RUNPORT!
echo   Press Ctrl+C in this window to stop it.
echo.
set "PORT=!RUNPORT!"
if not defined SHELF_NO_BROWSER (
  start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 50;$i++){ $c=New-Object Net.Sockets.TcpClient; try{ $c.Connect('127.0.0.1',!RUNPORT!); $c.Close(); Start-Process 'http://localhost:!RUNPORT!/'; break }catch{ Start-Sleep -Milliseconds 400 } }" >nul 2>nul
)
node server.mjs
set "CODE=!ERRORLEVEL!"
echo.
if "!CODE!"=="0" (
  echo   Shelf stopped.
) else (
  echo   Shelf exited with code !CODE!.
  set "EXITCODE=!CODE!"
)
goto :end

:already_running
echo.
call :ok "Shelf is already running on port !RUNPORT!"
if not defined SHELF_NO_BROWSER (
  start "" "http://localhost:!RUNPORT!/"
  echo          Opened it in your browser. Nothing else to do.
) else (
  echo          Open http://localhost:!RUNPORT!/ in your browser.
)
goto :end

:abort
echo.
echo   Cancelled. Nothing was started.
goto :end

rem ---- exits ---------------------------------------------------------------
:no_node
call :fail "Node.js was not found on PATH"
echo          Install Node 18 or newer from https://nodejs.org, then reopen this window.
goto :summary

:old_node
call :fail "Node !NODE_VER! is too old - Shelf needs Node 18 or newer"
echo          Install a current LTS from https://nodejs.org, then reopen this window.
goto :summary

:no_files
call :fail "server.mjs, index.html or src\ is missing next to start.bat"
echo          Run start.bat from the Shelf project folder.
goto :summary

:bad_arg_port
call :fail "!ARG_PORT! is not a port number between 1 and 65535"
echo          The port must be a number between 1 and 65535, for example: start.bat 5200
goto :summary

:bad_arg
echo.
echo   Unknown argument: %~1
set "EXITCODE=1"
goto :usage

:usage
echo.
echo   Shelf - Windows launcher
echo.
echo   Usage:
echo     start.bat              start on the port from .env or PORT (default 5180)
echo     start.bat 5200         start on port 5200
echo     start.bat --check      run the preflight checks and exit
echo     start.bat --help       show this help
echo.
echo   Preflight checks: Node 18+, project files, .env values, port free (and
echo   whether the program holding it is Shelf already), Google redirect port,
echo   model key.
echo.
echo   Set SHELF_NO_BROWSER=1 before running to skip opening the browser.
echo.
goto :end

:end
echo.
if defined DOUBLECLICK_LAUNCH pause >nul
exit /b !EXITCODE!

rem ---- helpers -------------------------------------------------------------
:ok
echo   [ok]   %~1
goto :eof

:warn
echo   [warn] %~1
set "WARNED=1"
goto :eof

:fail
echo   [fail] %~1
set "FAILED=1"
goto :eof

rem Exit 0 when %~1 is usable as a TCP port number, 1 when it is not.
:valid_port
if "%~1"=="" exit /b 1
echo %~1| findstr /r "^[1-9][0-9]*$" >nul
if errorlevel 1 exit /b 1
if %~1 GTR 65535 exit /b 1
exit /b 0

rem Find the PID listening on !RUNPORT!, if any (TCP, IPv4 or IPv6).
:probe_port
set "OWNER_PID="
for /f "tokens=5" %%P in ('netstat -ano -p TCP 2^>nul ^| findstr /i /c:"LISTENING" ^| findstr /c:":!RUNPORT! "') do if not defined OWNER_PID set "OWNER_PID=%%P"
goto :eof
