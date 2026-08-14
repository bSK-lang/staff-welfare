# Installation Notes

## Important: Database Library Issue

The project originally used `better-sqlite3` which requires Python and build tools on Windows. This has been changed to use `sqlite3` which has prebuilt binaries for Windows.

## Installation Steps

### 1. Clean Install
```cmd
# If you have a failed node_modules, remove it
rmdir /s /q node_modules

# Install dependencies
npm install
```

### 2. If Installation Fails

If `npm install` fails with Python/node-gyp errors, try these alternatives:

**Option A: Use prebuilt binaries**
```cmd
npm install sqlite3 --build-from-source=false
npm install
```

**Option B: Skip optional dependencies**
```cmd
npm install --no-optional
```

**Option C: Use alternative database (JSON-based fallback)**
If sqlite3 still fails, we can provide a JSON-based storage solution.

### 3. Start the Server
```cmd
npm start
```

## Expected Output

When the server starts successfully, you should see:
```
✅ Default admin created: admin@welfare.org / Admin@1234
✅ Database initialized successfully

🚀 Staff Welfare Scheme running at http://localhost:3000
   Staff login  → http://localhost:3000/staff-login.html
   Admin login  → http://localhost:3000/admin-login.html
```

## Troubleshooting

### Error: "Cannot find module 'sqlite3'"
```cmd
npm install sqlite3 --save
```

### Error: "Python not found"
The new version should not require Python. If you see this error:
```cmd
npm install sqlite3 --build-from-source=false
```

### Port 3000 already in use
```cmd
# Find process
netstat -ano | findstr :3000

# Kill it
taskkill /PID <PID_NUMBER> /F

# Or change port in .env
echo PORT=3001 >> .env
```

### Database errors
```cmd
# Delete database and restart
del database\welfare.db
npm start
```

## System Requirements

- Node.js v14 or higher
- Windows 10/11
- No Python required (using prebuilt binaries)
- No Visual Studio/Build Tools required

## Next Steps

Once installed successfully:
1. Open http://localhost:3000
2. Login as admin (see QUICKSTART.md for credentials)
3. Create staff accounts
4. Start using the system!

## Support

If installation continues to fail, please provide:
1. Node version: `node --version`
2. NPM version: `npm --version`
3. Windows version: `winver`
4. Full error log from `npm install`
