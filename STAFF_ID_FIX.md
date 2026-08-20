# Staff ID Display Fix

## Issue
The staff ID column in various management tables was displaying the ID of the admin who recorded the transaction (e.g., "ADMIN001") instead of the staff member's school ID (e.g., "RMUSWF198").

## Root Cause
The SQL queries were joining the `users` table on the `recorded_by` field (which contains the admin's ID) instead of the `user_id` field (which contains the staff member's ID). This caused the wrong staff number to be displayed.

## Changes Made

### Backend Changes (SQL Queries)

Updated the following route files to properly fetch the staff member's school ID:

1. **routes/contributions.js** (line 30-34)
   - Changed to join `profiles` table on `user_id` to get `staff_school_id`
   - Kept `recorded_by_staff` by joining with `users` table on `recorded_by`

2. **routes/benefits.js** (line 14-18)
   - Same pattern as contributions

3. **routes/loans.js** (line 76-80)
   - Same pattern for loan repayments

4. **routes/overheads.js** (line 14-18)
   - Same pattern for overheads

### Frontend Changes

1. **public/admin.html** (line 1125)
   - Updated the contributions management table to display `c.staff_school_id` instead of `c.recorded_by_staff`
   - Changed fallback from `'Admin'` to `'—'` for consistency

## Result
Now when viewing transaction records, the "Staff" column correctly displays:
- The staff member's school ID (e.g., "RMUSWF198") for the person the transaction is about
- Not the admin who recorded the transaction

## Technical Details

### Before:
```sql
SELECT mc.*, u.staff_number as recorded_by_staff
FROM monthly_contributions mc
LEFT JOIN users u ON u.id = mc.recorded_by  -- Wrong: admin's ID
WHERE mc.user_id = ?
```

### After:
```sql
SELECT mc.*, u.staff_school_id, 
       recorder.staff_number as recorded_by_staff
FROM monthly_contributions mc
LEFT JOIN profiles u ON u.user_id = mc.user_id  -- Correct: staff member's ID
LEFT JOIN users recorder ON recorder.id = mc.recorded_by
WHERE mc.user_id = ?
```

This pattern ensures:
- `staff_school_id` shows the staff member's school ID
- `recorded_by_staff` (if needed) shows who recorded the transaction
