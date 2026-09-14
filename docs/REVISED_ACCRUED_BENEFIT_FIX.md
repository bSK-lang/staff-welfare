# Revised Accrued Benefit Calculation Fix

**Date:** December 11, 2026  
**Issue:** Staff dashboard showing incorrect (inflated) revised accrued benefit values  
**Root Cause:** Double-counting of contributions in accrued benefit calculation

## Problem

The `/api/ledger/:userId` endpoint was incorrectly calculating the accrued benefit by doubling the contributions:

```javascript
// ❌ WRONG - in routes/ledger.js line 103
const accruedBase     = contributions;  // Already set to contributions
const accruedBenefit  = accruedBase + contributions + interest; // Doubles contributions!
```

This resulted in:
- `accruedBenefit = contributions + contributions + interest`
- Which then inflated `revisedAccrued = accruedBenefit - loanBalance`

## Solution

Fixed the calculation to match the admin ledger formula:

```javascript
// ✅ CORRECT - routes/ledger.js line 103
const accruedBenefit  = contributions;  // No double-counting
const revisedAccrued  = accruedBenefit - loanBalance;
```

## Formulas (Now Consistent Across System)

### Accrued Benefit
```
Accrued Benefit = Monthly Contributions Total
```

### Revised Accrued Benefit
```
Revised Accrued Benefit = Accrued Benefit - Loan Balance
```

### Loan Balance
```
Loan Balance = Σ(Amount Disbursed × (1 + Interest Rate / 100) - Repayments Made)
```
- Supports both old decimal format (0.10) and new whole number format (10)
- Never goes below zero per loan
- Subtracts actual repayments made

## Files Modified

**routes/ledger.js** (line 103)
- Changed: `const accruedBenefit = accruedBase + contributions + interest;`
- To: `const accruedBenefit = contributions;`
- Removed interest from calculation to match admin ledger

## Testing Verification

### Scenario 1: Positive Revised Accrued (with repayments)
Before fix (100 GHC contribution, 100 GHC loan at 10%, 100 GHC repaid):
- Contributions: 100.00
- Loan Balance: 10.00 (110 owed - 100 repaid)
- Accrued Benefit: ~200.00 (WRONG - doubled)
- Revised Accrued: ~190.00 (WRONG - inflated)

After fix:
- Contributions: 100.00
- Loan Balance: 10.00
- Accrued Benefit: 100.00 (CORRECT)
- Revised Accrued: 90.00 (CORRECT - 100 - 10)
- UI: Shows in primary/success color ✅

### Scenario 2: Negative Revised Accrued (deficit situation)
Example (100 GHC contribution, 200 GHC loan at 10%, no repayments):
- Contributions: 100.00
- Loan Balance: 220.00 (200 × 1.10)
- Accrued Benefit: 100.00
- Revised Accrued: **-120.00** (CORRECT - allows negatives)
- UI: Shows in **DANGER/RED** with deficit message ✅
- Format: "GHC -120.00" (negative sign preserved) ✅

## Impact

✅ Staff dashboard now shows correct revised accrued benefit  
✅ Matches admin ledger calculations  
✅ **Allows negative values when loan balance exceeds contributions**  
✅ **Visual danger indicators work correctly for deficit scenarios**  
✅ **Formatting displays negatives as "GHC -120.00" (with minus sign)**  

### Negative Value Handling
When a staff member's loan balance exceeds their contributions (deficit situation):
- The revised accrued benefit goes **negative** (e.g., -120.00)
- The metric card switches from **primary (blue)** to **danger (red)**
- Status text changes to "**Deficit - Outstanding Loans Exceed Benefits**"
- Benefit withdrawal form is **blocked** (cannot withdraw from deficit)
- All displays correctly show the negative amount with proper formatting

## Related Files

- `routes/ledger.js` - Staff ledger calculation (FIXED)
- `routes/admin.js` - Admin ledger calculation (was already correct)
- `public/staff.html` - Dashboard display with deficit indicators

## Related Issues

This fix completes the loan balance calculation improvements from:
- Interest rate migration (decimal → whole numbers)
- Loan balance formula update (subtracting repayments)
- Admin/staff ledger consistency

All financial calculations are now synchronized across the system.
