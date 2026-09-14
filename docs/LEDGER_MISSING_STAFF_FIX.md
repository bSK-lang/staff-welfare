# Fix: Missing Staff in Financial Ledger

## Issue
Staff members with admin roles (e.g., RMUSWF198 - Kwame Eyram) were missing from the "Per-Staff Financial Summary" table despite having valid welfare IDs and financial records.

## Root Cause
The query filtered by `WHERE u.role = 'staff'`, excluding users with admin roles who also have welfare IDs.

## Solution

### Changed Query Filter
**Before**:
```sql
WHERE u.role = 'staff' AND u.is_active = 1
```

**After**:
```sql
WHERE u.is_active = 1 
  AND u.staff_number IS NOT NULL 
  AND u.staff_number != 'ADMIN001'
```

### Enhanced Default Values
Added explicit `|| 0` fallbacks for all financial calculations to ensure robust null handling.

## Changes Made

1. **Query Filter**: Include all active users with welfare IDs (not just role='staff')
2. **Default Values**: All financial fields default to 0.00 for users without transactions
3. **Null Safety**: Added `?.t || 0` pattern throughout calculations

## Result
- ✅ RMUSWF198 (Kwame Eyram) now appears in ledger (GH₵ 4,000.00 contributions)
- ✅ All 139 active welfare ID holders included
- ✅ Zero balances display correctly instead of errors

**Files Modified**: `routes/admin.js`
