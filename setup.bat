@echo off
echo ========================================
echo RMU Staff Welfare Fund - Setup Script
echo ========================================
echo.

echo [1/3] Installing dependencies...
call npm install
if errorlevel 1 (
    echo ERROR: Failed to install dependencies
    pause
    exit /b 1
)

echo.
echo [2/3] Dependencies installed successfully!
echo.

echo [3/3] Setup complete!
echo.
echo ========================================
echo Ready to start!
echo ========================================
echo.
echo To start the server, run:
echo     npm start
echo.
echo Or for development mode with auto-restart:
echo     npm run dev
echo.
echo After starting, open your browser to:
echo     http://localhost:3000
echo.
echo Default admin credentials:
echo     Email: admin@welfare.org
echo     Password: Admin@1234
echo.
echo ========================================
pause
