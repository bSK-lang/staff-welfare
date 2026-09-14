# Fix: Admin Login After Password Change

## Issue
After changing the admin password through Admin Settings, login failed with "Invalid response from server" error. The password change appeared to work, but the new password couldn't be used to login.

## Root Cause
The system has **two separate admin tables**:

1. **`users` table** - Staff and admins with welfare IDs (e.g., ADMIN001, RMUSWF198)
2. **`admins` table** - Dedicated admin accounts (e.g., username: `admin`)

The Admin Settings password change was only updating the `users` table, but the `/admin/login` endpoint authenticates against the `admins` table. This caused a mismatch.

## Solution
Modified the `PUT /api/admin/profile/:id` route to:

1. **Detect which table** the admin account is in
2. **Update the correct table** dynamically
3. **Check both tables** for email uniqueness

### Code Changes

**Before** (only checked `users` table):
```javascript
const user = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
await db.run('UPDATE users SET password = ? WHERE id = ?', [hash, userId]);
```

**After** (checks both tables):
```javascript
let user = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
let isAdminsTable = false;

if (!user) {
  user = await db.get('SELECT * FROM admins WHERE id = ?', [userId]);
  isAdminsTable = true;
}

const tableName = isAdminsTable ? 'admins' : 'users';
await db.run(`UPDATE ${tableName} SET password = ? WHERE id = ?`, [hash, userId]);
```

## System Architecture

### Two Admin Systems

**1. Users Table Admins**:
- Welfare ID: ADMIN001, RMUSWF198, etc.
- Login via: `/login` (staff login page)
- Used by: Admins who also have staff/welfare participation

**2. Admins Table**:
- Username: `admin`, etc.
- Login via: `/admin/login` (dedicated admin login)
- Used by: Pure administrative accounts

### Authentication Flow

```
┌─────────────────────────┐
│  /admin/login page      │
│  (username/password)    │
└───────────┬─────────────┘
            │
            v
┌─────────────────────────┐
│ POST /auth/admin-login  │
│ (checks admins table)   │
└───────────┬─────────────┘
            │
            v
┌─────────────────────────┐
│  Admin Portal           │
│  (/admin)               │
└───────────┬─────────────┘
            │
            v
┌─────────────────────────┐
│  Admin Settings         │
│  (password change)      │
└───────────┬─────────────┘
            │
            v
┌─────────────────────────┐
│ PUT /admin/profile/:id  │
│ (NOW checks both tables)│
└─────────────────────────┘
```

## Files Modified
- `routes/admin.js` - PUT /admin/profile/:id endpoint

## Testing

### Test Scenario 1: Admins Table User
1. Login at `/admin/login` with username `admin`
2. Go to Admin Settings
3. Change password
4. Logout
5. ✅ Login with new password works

### Test Scenario 2: Users Table Admin
1. Login at `/login` with ADMIN001
2. Navigate to admin portal
3. Go to Admin Settings
4. Change password
5. Logout
6. ✅ Login with new password works

## Database Schema

### admins table
```sql
CREATE TABLE admins (
  id SERIAL PRIMARY KEY,
  username VARCHAR(255) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password TEXT NOT NULL,
  full_name VARCHAR(255),
  is_active BOOLEAN DEFAULT true,
  must_change_password BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### users table (with admin role)
```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  staff_number VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role VARCHAR(20) DEFAULT 'staff', -- can be 'admin'
  is_active BOOLEAN DEFAULT true,
  must_change_password BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

## Prevention
Future password/profile update endpoints should:
1. Always check which table the user is in
2. Update the correct table
3. Consider consolidating to a single admin system (future refactoring)

---

**Date**: September 2, 2026  
**Status**: ✅ Fixed  
**Breaking Changes**: None
