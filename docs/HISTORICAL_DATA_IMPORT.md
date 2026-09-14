# Historical Data Import Guide

## Overview
The Historical Data Import feature allows administrators to upload past transaction records (before the system was implemented) so staff members can see their complete financial history in the system.

## Features

### 1. **Historical Contributions Import**
Upload monthly contributions made before the system went live.

**Template Columns:**
- `Staff ID` - The staff member's school ID (e.g., RMUSWF198)
- `Month (YYYY-MM)` - The contribution month (e.g., 2023-01)
- `Amount` - Contribution amount in GH₵
- `Notes` (optional) - Any additional notes
- `Date Recorded` (optional) - The actual date the contribution was recorded (e.g., 2023-01-15)

**Example:**
```csv
Staff ID,Month (YYYY-MM),Amount,Notes,Date Recorded
RMUSWF198,2023-01,100.00,January contribution,2023-01-15
RMUSWF199,2023-01,100.00,,2023-01-15
```

### 2. **Historical Loans Import**
Upload loans that were disbursed before the system.

**Template Columns:**
- `Staff ID` - The staff member's school ID
- `Category` - Loan category name (e.g., Emergency, Personal, Education)
- `Amount Disbursed` - Principal amount disbursed
- `Interest Rate` - Interest rate percentage (e.g., 10 for 10%)
- `Term (Months)` - Loan duration in months
- `Status` - Loan status: `pending`, `active`, `closed`, or `rejected`
- `Notes` (optional) - Additional information
- `Date` (optional) - Disbursement date

**Example:**
```csv
Staff ID,Category,Amount Disbursed,Interest Rate,Term (Months),Status,Notes,Date
RMUSWF198,Emergency,1000.00,10,12,active,Emergency loan,2023-02-01
RMUSWF199,Personal,500.00,10,6,closed,,2023-03-01
```

### 3. **Historical Benefits Import**
Upload benefit withdrawals from the past.

**Template Columns:**
- `Staff ID` - The staff member's school ID
- `Month (YYYY-MM)` - Month of withdrawal
- `Amount` - Withdrawal amount in GH₵
- `Notes` (optional) - Additional details
- `Date` (optional) - Actual withdrawal date

**Example:**
```csv
Staff ID,Month (YYYY-MM),Amount,Notes,Date
RMUSWF198,2023-06,200.00,Mid-year benefit,2023-06-30
RMUSWF199,2023-06,200.00,,2023-06-30
```

### 4. **Historical Loan Repayments Import**
Upload loan repayment records from the past.

**Template Columns:**
- `Staff ID` - The staff member's school ID
- `Loan Category` - The category of the loan being repaid
- `Month (YYYY-MM)` - Month of repayment
- `Amount` - Repayment amount
- `Type` - Either `recovery` (normal repayment) or `refund`
- `Notes` (optional) - Additional information
- `Date` (optional) - Actual repayment date

**Example:**
```csv
Staff ID,Loan Category,Month (YYYY-MM),Amount,Type,Notes,Date
RMUSWF198,Emergency,2023-03,100.00,recovery,March payment,2023-03-31
RMUSWF199,Personal,2023-04,100.00,recovery,,2023-04-30
```

### 5. **Historical Interest/Profit Import**
Upload historical interest earned and profit share allocations.

**Template Columns:**
- `Staff ID` - The staff member's school ID
- `Period (YYYY-MM)` - The period for which interest was calculated
- `Interest Earned` - Amount of interest earned
- `Profit Share` (optional) - Profit share amount allocated

**Example:**
```csv
Staff ID,Period (YYYY-MM),Interest Earned,Profit Share
RMUSWF198,2023-12,50.00,25.00
RMUSWF199,2023-12,45.00,22.50
```

### 6. **Opening Balance/Carry Over Import**
Upload opening balances from previous year.

**Template Columns:**
- `Staff ID` - The staff member's school ID
- `Period (YYYY or YYYY-MM)` - The period (year or specific month)
- `Opening Balance` - The carry-over amount from previous year

**Example:**
```csv
Staff ID,Period (YYYY or YYYY-MM),Opening Balance
RMUSWF198,2023,1500.00
RMUSWF199,2023-01,1200.00
```

## How to Use

### Step 1: Access Historical Data Import
1. Log in to the admin portal
2. Navigate to **Data Import → Historical Data** in the sidebar
3. You'll see six import sections for different data types

### Step 2: Download Template
1. Click the "📥 Download Template" button for the data type you want to import
2. A CSV template file will be downloaded to your computer
3. Open the template in Excel or any spreadsheet software

### Step 3: Fill in Your Data
1. Fill in your historical data row by row
2. Follow the column format exactly as shown in the template
3. **Important:** Do NOT change the column headers
4. Save the file as Excel (.xlsx) or CSV format

### Step 4: Upload the File
1. Click the "📤 Upload Excel/CSV File" button for the relevant data type
2. Select your filled-in file
3. Click "Upload" to confirm
4. Wait for the system to process the file

### Step 5: Review Results
After upload, you'll see a summary:
- **Total:** Number of rows in your file
- **Successful:** Number of successfully imported records
- **Failed:** Number of failed records
- **Errors:** Detailed error messages for failed records (if any)

## Important Notes

### Staff ID Matching
- The system will match staff members using EITHER their **Staff ID** (staff_school_id) OR their **Welfare ID** (staff_number)
- Make sure staff members exist in the system before importing their data
- Staff members must be created first through "Staff Management"

### Date Formats
- **Month fields:** Must be in `YYYY-MM` format (e.g., 2023-01, 2024-12)
- **Date fields (optional):** Can be in various formats:
  - `YYYY-MM-DD` (e.g., 2023-01-15)
  - `DD/MM/YYYY` (e.g., 15/01/2023)
  - Excel date format (will be automatically converted)
- If you don't provide a date, the system will use the current date

### Loan Categories
- For loan imports, if a category doesn't exist, it will be created automatically
- For repayment imports, the loan must already exist and be in `active` status

### Duplicate Prevention
- **Contributions:** The system prevents duplicate entries for the same staff member and month
- **Loans:** Multiple loans can exist for the same staff member
- **Benefits:** Multiple withdrawals can exist for the same month
- **Repayments:** Multiple repayments can be recorded

### Data Validation
The system validates:
- Staff member exists
- Required fields are filled
- Date formats are correct
- Amount values are positive numbers
- Status values are valid (for loans)
- Type values are valid (for repayments)

## Troubleshooting

### Common Errors

**"Staff ID not found"**
- The staff member doesn't exist in the system
- Solution: Create the staff member first, or check the Staff ID spelling

**"Invalid month format"**
- The month is not in YYYY-MM format
- Solution: Change to format like 2023-01, not 01/2023 or January 2023

**"Invalid amount"**
- Amount is zero, negative, or not a number
- Solution: Use positive numbers with decimals (e.g., 100.00)

**"Contribution already exists for this month"**
- A contribution for this staff member and month already exists
- Solution: Either delete the existing record or skip this row

**"No active loan found for category"** (Repayments only)
- The loan doesn't exist or is not in active status
- Solution: Import the loan first, or check the loan category name

### Best Practices

1. **Start Small:** Test with a small file (5-10 records) first
2. **One Type at a Time:** Import one data type completely before moving to the next
3. **Chronological Order:** Import data in chronological order (oldest first)
4. **Backup First:** Keep a backup of your original data
5. **Verify After Import:** Check a few staff members' records after import to ensure accuracy

## Example Workflow

### Importing Complete Historical Data for 2023-2024

1. **First:** Import staff members (if not already in system)
2. **Second:** Import opening balances/carry over (from 2022 or earlier)
3. **Third:** Import historical contributions (2023-01 to 2024-12)
4. **Fourth:** Import historical loans
5. **Fifth:** Import historical loan repayments
6. **Sixth:** Import historical benefits
7. **Seventh:** Import historical interest/profit allocations
8. **Last:** Verify data by checking staff ledgers and individual staff records

## File Format Support

- **.xlsx** - Excel 2007 and later
- **.xls** - Excel 2003 and earlier
- **.csv** - Comma-separated values

Maximum file size: 10MB

## After Import

Once imported, historical data will:
- ✅ Appear in staff members' transaction history
- ✅ Be included in all calculations (totals, balances, etc.)
- ✅ Show the original dates (if provided)
- ✅ Be visible to both admin and staff users
- ✅ Update the dashboard summary statistics

## Security

- Only administrators can import historical data
- All imports are logged with the admin's user ID
- The `recorded_by` field tracks who imported the data

## Need Help?

If you encounter issues:
1. Check the error messages in the upload summary
2. Verify your data format matches the template exactly
3. Ensure all staff members exist in the system before importing their data
4. Contact system support if problems persist
