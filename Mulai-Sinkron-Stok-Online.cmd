@echo off
cd /d "%~dp0"
if not exist ".env.stock" (
  echo Buat file .env.stock sesuai panduan di README.md.
  pause
  exit /b 1
)
if not exist "sync-online\node_modules\@vercel\blob\package.json" (
  call npm ci --prefix sync-online --ignore-scripts
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
node --env-file=.env.stock sync-online/publish.mjs
pause
