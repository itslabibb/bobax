@echo off
node "%~dp0update-stock.mjs"
if errorlevel 1 (
  echo Stok belum diperbarui. Pastikan Bibbux Monitor dan Node.js tersedia.
) else (
  echo File public\stock.json sudah sesuai dengan data Bibbux Monitor.
)
pause
