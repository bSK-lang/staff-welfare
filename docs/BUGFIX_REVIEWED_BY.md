# Bug Fix: Application Approval Foreign Key Constraint Error

## Issue Description

When approving membership applications, the system was throwing a foreign key constraint error:

```
Server error: insert or update on table "membership_applications" 
violates foreign key constraint "membership_applications_reviewed_by_fkey"
```

However, the applicant was still being added to staff management (user account was created successfully).

## Root Cause

The PostgreSQL schema had a foreign key constraint on the `reviewed_by` column:

```sql
reviewed_by INTEGER REFERENCES users(id)
```

This constraint expected `reviewed_by` to reference an ID from the `users` table (which contains staff members). However, the application approval logic sets `reviewed_by` to `req.user.id`, which is the **admin's ID from the `admins` table**, not a user ID.

### Why the Applicant Was Still Added

The approval process follows this order:
1. ✅ Create user account in `users` table
2. ✅ Create profile in `profiles` table  
3. ❌ Update application status with `reviewed_by` (FAILS here due to foreign key constraint)

Since the error occurred at step 3, the user account was already created, which is why the applicant appeared in staff management.

## Solution

### 1. Schema Changes

Removed the foreign key constraint from both PostgreSQL and SQLite schemas:

**Before:**
```sql
reviewed_by INTEGER REFERENCES users(id)  -- ❌ Wrong table reference
```

**After:**
```sql
reviewed_by INTEGER  -- Admin ID from admins table (not users)
```

### 2. Database Migration (PostgreSQL Only)

For PostgreSQL databases, run the migration to remove the constraint:

```bash
node run-migration.js migrations/fix-reviewed-by-constraint.sql
```

**Note:** SQLite does not enforce foreign key constraints by default, so no migration is needed for SQLite.

## Files Modified

1. `database/schema-postgres.js` - Removed foreign key constraint, added comment
2. `database/schema.js` - Added clarifying comment for consistency
3. `migrations/fix-reviewed-by-constraint.sql` - Migration script (new)
4. `run-migration.js` - Migration runner utility (new)

## Testing

After applying the fix:

1. ✅ Approve a membership application
2. ✅ Verify the applicant is added to staff management
3. ✅ Verify the application status changes to "Approved"
4. ✅ Verify no error messages appear
5. ✅ Check that `reviewed_by` contains the admin's ID

## Why This Design Is Correct

The `admins` and `users` tables serve different purposes:
- `users` - Staff members who are welfare fund members
- `admins` - Administrative personnel who manage the system

It makes sense that admins (not staff users) review applications, so `reviewed_by` should store admin IDs. The foreign key constraint was incorrectly pointing to the wrong table.

## Alternative Solutions Considered

1. **Create a foreign key to admins table** - Not ideal because it creates tight coupling
2. **Store admin username instead of ID** - Less efficient for queries
3. **Current solution: No constraint** - ✅ Most flexible, allows admin IDs without tight coupling

The no-constraint approach is preferred because:
- `reviewed_by` is optional (can be NULL)
- It's a soft reference for audit purposes only
- Admin records are rarely deleted
- Provides flexibility for future changes
