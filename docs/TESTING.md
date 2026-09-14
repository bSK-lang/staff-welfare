# Testing Checklist

## Pre-Testing Setup

- [ ] Run `npm install` or `setup.bat`
- [ ] Start server with `npm start` or `start.bat`
- [ ] Verify server is running at http://localhost:3000
- [ ] Open browser console (F12) to check for errors

---

## 🛡️ Admin Portal Testing

### Authentication
- [ ] Access http://localhost:3000/admin-login.html
- [ ] Login with default credentials (admin@welfare.org / Admin@1234)
- [ ] Verify redirect to admin dashboard
- [ ] Check JWT token stored in localStorage
- [ ] Logout and verify redirect to login page

### Dashboard Overview
- [ ] View system-wide statistics
- [ ] Verify all stat cards display "—" or numbers (not "undefined")
- [ ] Check financial formulas section
- [ ] Check overhead summary display

### Pending Loans
- [ ] Navigate to "Pending Loans"
- [ ] Should show "No pending applications" initially
- [ ] Create a staff loan application to test approval workflow

### Staff Management
- [ ] Navigate to "Staff Management"
- [ ] Click "+ Create Staff"
- [ ] Fill form with test data:
  ```
  Staff Number: STAFF001
  Email: staff1@test.com
  Password: Test@123
  First Name: John
  Surname: Doe
  Phone: 08012345678
  ```
- [ ] Submit and verify success toast
- [ ] Verify staff appears in table
- [ ] Test "🔒 Deactivate" button
- [ ] Test "✅ Activate" button
- [ ] Test "🔑 Reset Password" functionality

### Contributions Management
- [ ] Navigate to "Contributions"
- [ ] Select the created staff member
- [ ] Record a contribution:
  ```
  Month: Current month (YYYY-MM)
  Amount: 5000
  ```
- [ ] Verify success toast
- [ ] Change filter dropdown to the staff member
- [ ] Verify contribution appears in table
- [ ] Test delete button (🗑️)

### Loans Management
- [ ] Navigate to "Loans Management"
- [ ] Test "Disburse Loan" form:
  ```
  Staff: Select created staff
  Category: Emergency
  Amount: 50000
  Rate: 10%
  Term: 12 months
  ```
- [ ] Submit and verify success
- [ ] Test "Record Repayment" section:
  - Select staff (should load their active loans)
  - Select the loan
  - Enter repayment: 5000, type: recovery
  - Submit and verify

### Benefits Management
- [ ] Navigate to "Benefits Management"
- [ ] Record a benefit withdrawal:
  ```
  Staff: Select staff
  Month: Current month
  Amount: 2000
  ```
- [ ] Verify success toast

### Overheads Management
- [ ] Navigate to "Overheads Management"
- [ ] Record an overhead:
  ```
  Staff: Select staff
  Scope: Individual
  Type: Purchases
  Amount: 1000
  Month: Current month
  ```
- [ ] Verify success toast

### Staff Ledger
- [ ] Navigate to "Staff Ledger"
- [ ] Click "🔄 Refresh"
- [ ] Verify staff financial data displays correctly
- [ ] Check all columns have values

### Settings
- [ ] Navigate to "Settings"
- [ ] Verify current values load
- [ ] Change default interest rate to 12
- [ ] Change default loan term to 18
- [ ] Save and verify success toast

---

## 👤 Staff Portal Testing

### Authentication
- [ ] Access http://localhost:3000/staff-login.html
- [ ] Login with created staff credentials
- [ ] Verify redirect to staff dashboard
- [ ] Logout and verify redirect

### Overview
- [ ] View personal statistics dashboard
- [ ] Check stat cards display correctly
- [ ] Verify "Recent Contributions" table
- [ ] Verify "Active Loans" table

### My Profile
- [ ] Navigate to "My Profile"
- [ ] Verify all fields populated from admin creation
- [ ] Update profile information:
  ```
  Other Names: Middle
  Phone: 08098765432
  Account Number: 1234567890
  Next of Kin: Jane Doe
  ```
- [ ] Click "💾 Save Changes"
- [ ] Verify success toast

### Beneficiaries Management
- [ ] Click "+ Add" to add first beneficiary:
  ```
  Full Name: Jane Doe
  Relationship: Spouse
  Phone: 08012345678
  Share %: 50
  ```
- [ ] Add second beneficiary:
  ```
  Full Name: John Jr
  Relationship: Son
  Share %: 50
  ```
- [ ] Verify total shows 100% and progress bar is green
- [ ] Try adding 5th beneficiary (should show warning)
- [ ] Try saving with shares totaling 80% (should show error)
- [ ] Adjust to 100% and save successfully
- [ ] Remove a beneficiary (✕ button)
- [ ] Verify total updates automatically

### Monthly Contributions
- [ ] Navigate to "Monthly Contributions"
- [ ] Verify contribution recorded by admin appears
- [ ] Check total displays correctly
- [ ] Verify all columns populated

### Loans
- [ ] Navigate to "Loans"
- [ ] Should see tabs for all 9 loan categories
- [ ] Click "Emergency" tab
- [ ] Verify loan disbursed by admin appears
- [ ] Check calculated fields:
  - Amount received = Amount disbursed × (1 + rate)
  - Balance = Received - Recovered
- [ ] Click "📋" button to view repayments
- [ ] Verify repayment history modal displays
- [ ] Close modal

#### Apply for New Loan
- [ ] Click "+ Apply for Loan"
- [ ] Fill application:
  ```
  Category: Long Term
  Amount: 100000
  Rate: 10
  Term: 24
  ```
- [ ] Verify "Loan Received" auto-calculates (110000)
- [ ] Submit application
- [ ] Verify success toast "pending admin approval"
- [ ] Navigate away and back - new loan should show as "Pending"

### Benefits
- [ ] Navigate to "Benefits"
- [ ] Verify benefit withdrawal recorded by admin
- [ ] Check total displays

### Overheads
- [ ] Navigate to "Overheads"
- [ ] Check "Individual Overheads" summary card
- [ ] Check "Group Overheads" summary card
- [ ] Verify detail table shows overhead recorded by admin

### My Ledger
- [ ] Navigate to "My Ledger"
- [ ] Verify all 6 stat cards display:
  - Total Contributions
  - Loan Disbursed
  - Loan Received
  - Loan Recovered
  - Loan Balance
  - Benefits Withdrawn
- [ ] Check "Financial Formulas" table:
  - Profit
  - Dividend
  - Interest
  - Accrued Benefit
  - Revised Accrued Benefit
- [ ] Verify "Monthly Contributions" history table

### Change Password
- [ ] Navigate to "Change Password"
- [ ] Fill form:
  ```
  Current: Test@123
  New: NewPass@123
  Confirm: NewPass@123
  ```
- [ ] Submit and verify success
- [ ] Logout and login with new password

---

## 🔄 Cross-Portal Workflow Testing

### Complete Loan Cycle
1. **Staff:** Apply for loan (should be "Pending")
2. **Admin:** Go to "Pending Loans"
3. **Admin:** Click "✅ Approve"
4. **Staff:** Refresh loans page - status should be "Active"
5. **Admin:** Record repayments monthly
6. **Staff:** View updated balance in real-time
7. **Admin:** Record final repayment
8. **Staff:** Loan status should change to "Closed"

### Financial Calculations Flow
1. **Admin:** Record contribution for staff
2. **Admin:** Disburse loan to staff
3. **Staff:** Check "My Ledger" - verify:
   - Accrued Benefit increases by contribution
   - Loan Balance shows correctly
   - Revised Accrued = Accrued - Loan Balance
4. **Admin:** Record loan repayment
5. **Staff:** Refresh ledger - verify balance decreases

---

## 🐛 Error Handling Tests

### Form Validations
- [ ] Try submitting empty forms - should show validation errors
- [ ] Try negative amounts - should prevent submission
- [ ] Try beneficiary shares > 100% - should show error
- [ ] Try beneficiary shares < 100% - should show error
- [ ] Try adding 5th beneficiary - should show warning

### Authentication Errors
- [ ] Try wrong password - should show error
- [ ] Try wrong email - should show error
- [ ] Try staff login on admin portal - should fail
- [ ] Try admin login on staff portal - should fail
- [ ] Access protected page without login - should redirect

### Authorization Tests
- [ ] Staff try to access admin endpoints directly (via browser console):
  ```javascript
  fetch('/api/admin/staff', {
    headers: { 'Authorization': 'Bearer ' + localStorage.getItem('wf_token') }
  })
  ```
  Should return 403 Forbidden
- [ ] Staff try to access another staff member's data
  Should return 403 Forbidden

### Data Integrity
- [ ] Try creating staff with duplicate staff number - should fail
- [ ] Try creating staff with duplicate email - should fail
- [ ] Delete a contribution and verify totals update
- [ ] Deactivate staff and verify they cannot login

---

## 📱 Responsive Testing

### Desktop (1920x1080)
- [ ] All layouts display correctly
- [ ] Sidebar fully visible
- [ ] Tables fit without horizontal scroll
- [ ] Forms grid properly

### Tablet (768px)
- [ ] Sidebar collapses/toggles
- [ ] Menu button (☰) appears
- [ ] Stats grid adjusts to 2 columns
- [ ] Tables scroll horizontally
- [ ] Forms stack vertically

### Mobile (375px)
- [ ] All content accessible
- [ ] Touch targets large enough
- [ ] Modals fit screen
- [ ] Text readable without zoom

---

## 🚀 Performance Tests

- [ ] Page load time < 2 seconds
- [ ] API responses < 500ms for typical queries
- [ ] No console errors during normal operation
- [ ] No memory leaks (check DevTools Memory tab)
- [ ] Smooth animations and transitions

---

## 🔒 Security Tests

### Password Security
- [ ] Passwords not visible in network requests (check Network tab)
- [ ] Passwords hashed in database (check welfare.db)
- [ ] Minimum 6 characters enforced

### Token Security
- [ ] Token expires after configured time (8 hours default)
- [ ] Expired token redirects to login
- [ ] Token includes only necessary claims (id, role, staff_number)

### SQL Injection Prevention
- [ ] Try SQL injection in forms: `'; DROP TABLE users; --`
- [ ] Should be safely escaped/parameterized

---

## 📊 Data Accuracy Tests

### Loan Calculations
Test loan with:
- Amount: 50,000
- Rate: 10%
- Expected Received: 55,000

- [ ] Received calculates correctly (50,000 × 1.1 = 55,000)
- [ ] After 10,000 repayment, balance = 45,000
- [ ] After full repayment, balance = 0 and status = Closed

### Financial Formulas
Given:
- Contributions: 60,000
- Loan Disbursed: 50,000
- Loan Received: 55,000
- Loan Recovered: 10,000
- Benefits Withdrawn: 10,000

Expected:
- Profit = 55,000 - 50,000 = 5,000
- Loan Balance = 55,000 - 10,000 = 45,000
- Dividend = 5,000 / (60,000 - 10,000) = 0.1
- Interest = 0.1 × 5,000 = 500
- Accrued = 60,000 + 500 = 60,500
- Revised = 60,500 - 45,000 = 15,500

- [ ] All calculations match expected values

---

## ✅ Final Checks

- [ ] No JavaScript errors in console
- [ ] All images/icons load correctly
- [ ] All buttons have proper hover states
- [ ] All forms have proper validation
- [ ] All toasts display correctly
- [ ] All modals open/close properly
- [ ] All tables display data correctly
- [ ] All navigation works smoothly
- [ ] Database persists after server restart
- [ ] README documentation is accurate

---

## 🎯 Test Results Summary

**Date Tested:** _______________  
**Tester:** _______________  
**Browser:** _______________  
**OS:** _______________

**Pass Rate:** _____ / _____ tests passed

**Critical Issues Found:**
1. _______________
2. _______________

**Minor Issues Found:**
1. _______________
2. _______________

**Notes:**
_______________________________________________
_______________________________________________
_______________________________________________

---

## 🔧 Common Issues & Solutions

### Issue: "Cannot find module"
**Solution:** Run `npm install` again

### Issue: "Port 3000 already in use"
**Solution:** Kill process or change port in .env

### Issue: "Database locked"
**Solution:** Stop server, delete .db-shm and .db-wal files

### Issue: Calculations showing NaN
**Solution:** Check that all numeric fields have valid numbers

### Issue: Toast not appearing
**Solution:** Check browser console for JavaScript errors

---

**Happy Testing! 🧪**
