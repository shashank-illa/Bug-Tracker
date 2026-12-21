@echo off
setlocal
set "ROOT=%~dp0"

echo Building the API server...
pushd "%ROOT%server"
call npm run build
if errorlevel 1 (
  echo.
  echo Server build failed. Fix the errors above and run start-app.bat again.
  popd
  pause
  exit /b 1
)
popd

echo Starting the API server and client in separate windows...
start "Bug Tracker API" /D "%ROOT%server" cmd /k "npm run start"
start "Bug Tracker Client" /D "%ROOT%client" cmd /k "npm run dev"

echo.
echo Client: http://localhost:5173
echo API:    http://localhost:4000
echo Keep both opened terminal windows running while using the app.
endlocal
