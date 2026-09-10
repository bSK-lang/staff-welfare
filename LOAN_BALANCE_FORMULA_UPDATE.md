# Loan Balance Formula Update

## 🔄 Formula Changes Implemented

### **NEW Loan Balance Calculation**
**Formula**: `loan_balance = loan_disbursed × (1 + interest_rate)`

**Key Changes**:
1. **Interest Rate Format**: Changed from percentage to decimal
   - **Before**: 10% stored as `10` → calculation: `amount × (1 + 10/100)`
   - **After**: 10% stored as `0.10` → calculation: `amount × (1 + 0.10)`

2. **Loan Balance Logic**: Now calculated directly from disbursed amount + interest
   - **Before**: `loan_balance = amount_received - repayments_recovered`
   - **After**: `loan_balance = amount_disbursed × (1 + interest_rate)`

## 📁 Files Updated

### 1. **routes/loans.js**
- Updated `amount_received` calculation to use decimal interest rates
- Updated individual loan balance calculation to use new formula
- Added `old_loan_balance` field for reference during transition

### 2. **routes/admin.js** 
- Updated staff ledger to calculate loan balance using new formula
- Added query to fetch loan details with interest rates
- Updated `loan_balance` calculation for staff summary table

### 3. **routes/ledger.js**
- Updated detailed ledger calculations to use new formula
- Added interest rate to loan query
- Updated loan balance calculation logic

### 4. **routes/historical-import.js**
- Updated historical import to use decimal interest rates

## 🎯 Business Impact

**Before**: Loan balance decreased as repayments were made
**After**: Loan balance is fixed at disbursed amount + interest regardless of repayments

**Example**:
```
Loan Details:
- Amount Disbursed: GHC 1,000
- Interest Rate: 10% (stored as 0.10)

OLD CALCULATION:
- Amount Received: GHC 1,000 × (1 + 10/100) = GHC 1,100
- Loan Balance: GHC 1,100 - Repayments Made

NEW CALCULATION: 
- Amount Received: GHC 1,000 × (1 + 0.10) = GHC 1,100
- Loan Balance: GHC 1,000 × (1 + 0.10) = GHC 1,100 (fixed)
```

## ⚠️ Important Notes

1. **Interest Rate Input**: When creating new loans, interest rates must now be entered as decimals:
   - 10% = 0.10
   - 15% = 0.15
   - 5% = 0.05

2. **Existing Data**: Any existing loans with percentage-format interest rates will need data migration

3. **Repayments**: Loan repayments are still tracked but no longer affect the displayed loan balance

4. **Frontend Updates**: May need to update frontend forms to indicate decimal format for interest rates

## 🔍 Testing Required

- [ ] Test loan creation with decimal interest rates
- [ ] Verify staff ledger calculations are correct
- [ ] Check individual loan balance displays
- [ ] Test historical import functionality
- [ ] Verify admin dashboard calculations

---

**Status**: ✅ **IMPLEMENTED**  
**Date**: $(date)
**Updated By**: AI Assistant