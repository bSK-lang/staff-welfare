# Admin Password Update Fix

## Problem
The admin password update function was failing silently:
- UI showed success message and redirected to login
- Password was never actually updated in the database
- Old password still worked after "successful" change
- No error messages displayed to user

## Root Cause
1. **No verification of UPDATE query result**: The backend code executed `db.run()` UPDATE query but never checked if it actually modified any rows
2. **Silent frontend failure**: Frontend automatically redirected on any response, even if the backend failed
3. **No post-update verification**: No check to confirm the password hash actually changed in the database

## Solution Implemented

### Backend Changes (`routes/admin.js` - PUT `/api/admin/profile/:id`)

#### 1. Added Row Count Verification
```javascript
const updateResult = await db.run(
  `UPDATE ${tableName} SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, 
  [hash, userId]
);

// Verify the update actually affected a row
if (!updateResult || updateResult.changes === 0) {
  console.error(`Password update failed: no rows affected for ${tableName}.${userId}`);
  return res.status(500).json({ error: 'Password update failed: database did not update any rows' });
}
```

#### 2. Added Post-Update Verification
```javascript
// Explicitly verify the password was updated by reading it back
const updatedUser = await db.get(`SELECT password FROM ${tableName} WHERE id = ?`, [userId]);
if (!updatedUser || updatedUser.password === user.password) {
  console.error(`Password verification failed: hash unchanged in database for ${tableName}.${userId}`);
  return res.status(500).json({ error: 'Password update verification failed: password unchanged in database' });
}
```

#### 3. Enhanced Logging
- Logs UPDATE query result including `changes` count
- Logs success/failure of verification step
- Provides detailed error messages for debugging

#### 4. Fixed SQL Syntax
- Changed `NOW()` to `CURRENT_TIMESTAMP` for PostgreSQL compatibility
- Ensured db-adapter properly converts queries

### Frontend Changes (`public/admin.html` - `updateAdminProfile()`)

#### 1. Proper Error Handling
```javascript
} catch(e) { 
  // Display the exact server error message
  const errorMsg = e.message || 'An error occurred while updating your profile';
  toast(errorMsg, 'error');
  console.error('Profile update error:', e);
}
```

#### 2. Conditional Redirect
```javascript
// Only redirect if the update was actually successful
if (result && result.message) {
  toast('Admin profile updated successfully! Please login again with your new credentials.', 'success');
  
  // Clear form
  document.getElementById('adminProfileForm').reset();
  
  // If email or password changed, logout after 2 seconds
  setTimeout(() => {
    clearSession();
    window.location.href = '/admin/login';
  }, 2000);
} else {
  toast('Profile update completed but received unexpected response', 'warning');
}
```

## Verification Flow

### Current Password Validation
1. ✅ User submits current password (required field)
2. ✅ Backend fetches user record from correct table (`admins` or `users` based on JWT token type)
3. ✅ Uses `bcrypt.compareSync()` to verify current password
4. ✅ Returns `401` error if password doesn't match

### Password Update Process
1. ✅ Hash new password using `bcrypt.hashSync()` with 12 rounds
2. ✅ Execute UPDATE query with parameterized values
3. ✅ Check `updateResult.changes` to ensure row was affected
4. ✅ Read password hash back from database
5. ✅ Compare old hash vs new hash to confirm change
6. ✅ Return `500` error if verification fails

### Frontend Response Handling
1. ✅ Display server error messages directly to user
2. ✅ Only redirect on confirmed success (200 response with message)
3. ✅ Log all errors to console for debugging
4. ✅ No automatic redirect on error

## Testing Checklist

- [ ] Test with correct current password → should succeed
- [ ] Test with incorrect current password → should show "Current password is incorrect"
- [ ] Test with password < 6 characters → should show "New password must be at least 6 characters"
- [ ] Test with mismatched passwords → should show "New passwords do not match"
- [ ] Verify new password works after successful change
- [ ] Verify old password no longer works after change
- [ ] Check server logs show detailed update information
- [ ] Test with both admin table and users table accounts

## Database Adapter Context

The PostgreSQL adapter (`database/db-adapter.js` and `schema-postgres.js`) returns:
```javascript
{
  lastID: result.rows[0]?.id || null,
  changes: result.rowCount  // Number of rows affected by UPDATE/DELETE
}
```

This is now properly checked to ensure updates actually succeed.

## Files Modified

1. `routes/admin.js` - PUT `/api/admin/profile/:id` endpoint
   - Added row count verification
   - Added post-update verification
   - Enhanced error handling and logging
   - Fixed SQL syntax for PostgreSQL

2. `public/admin.html` - `updateAdminProfile()` function
   - Improved error message display
   - Conditional redirect based on success
   - Better logging for debugging

## Technical Details

- **Database**: Dual-table system (admins table for username login, users table for welfare ID login)
- **Authentication**: JWT token with `{id, type}` where type is 'admin' or 'staff'
- **Password Hashing**: bcrypt with 12 rounds
- **Validation**: express-validator for request validation
- **Database Adapter**: Unified interface supporting both SQLite (dev) and PostgreSQL (production)
