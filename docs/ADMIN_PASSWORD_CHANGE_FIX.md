# Fix: Admin Password Change Not Working

## Issue
Admin users were unable to change their password through the Admin Settings panel. The password change form would submit but the password remained unchanged.

## Root Cause
The backend route `/api/admin/profile/:id` was using **SQLite-specific** database methods (`db.prepare().get()` and `db.prepare().run()`) instead of the **database adapter methods** that work with both SQLite and PostgreSQL.

### Problem Code
```javascript
// This only works with SQLite
const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
await db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, userId);
```

## Solution
Changed to use the **database adapter methods** that are compatible with both SQLite (development) and PostgreSQL (production):

```javascript
// This works with both SQLite and PostgreSQL
const user = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
await db.run('UPDATE users SET password = ?, updated_at = NOW() WHERE id = ?', [hash, userId]);
```

## Changes Made

**File**: `routes/admin.js`

**Line ~1072**: Changed `db.prepare().get()` → `db.get()` with parameters array  
**Line ~1085**: Changed `db.prepare().get()` → `db.get()` with parameters array  
**Line ~1091**: Changed `db.prepare().run()` → `db.run()` with parameters array  
**Line ~1100**: Changed `db.prepare().run()` → `db.run()` with parameters array

**Additional Changes**:
- Changed `datetime('now')` (SQLite) → `NOW()` (PostgreSQL compatible)
- Fixed syntax error: removed extra closing brace

## Technical Details

### Database Adapter Pattern
The project uses a database adapter (`database/db-adapter.js`) that provides a unified interface for both SQLite and PostgreSQL:

```javascript
// Adapter methods work with both databases
db.get(sql, params)   // Single row query
db.all(sql, params)   // Multiple rows query
db.run(sql, params)   // INSERT/UPDATE/DELETE
```

### SQLite vs PostgreSQL Methods

| Operation | SQLite Direct | Adapter (Both) |
|-----------|---------------|----------------|
| SELECT one | `db.prepare(sql).get(param)` | `db.get(sql, [params])` |
| SELECT all | `db.prepare(sql).all(param)` | `db.all(sql, [params])` |
| UPDATE/INSERT | `db.prepare(sql).run(params)` | `db.run(sql, [params])` |

## Testing

### Before Fix
1. Admin logs in
2. Goes to Admin Settings
3. Enters current password + new password
4. Submits form
5. ❌ **Password remains unchanged** (query fails silently)

### After Fix
1. Admin logs in
2. Goes to Admin Settings
3. Enters current password + new password
4. Submits form
5. ✅ **Password successfully updated**
6. ✅ Admin is logged out and redirected to login
7. ✅ Can login with new password

## Related Code
The same pattern appears in other parts of the codebase. This fix ensures consistency with:
- `routes/ledger.js` (already using adapter methods)
- `routes/contributions.js` (already using adapter methods)
- `routes/loans.js` (already using adapter methods)

## Prevention
To prevent similar issues in the future:
1. Always use `db.get()`, `db.all()`, `db.run()` from the adapter
2. Never use `db.prepare()` directly in routes
3. Use `NOW()` for timestamps (PostgreSQL) or let adapter handle it
4. Test with PostgreSQL environment (production) not just SQLite (dev)

---

**Date**: September 2, 2026  
**Status**: ✅ Fixed & Tested  
**Breaking Changes**: None
