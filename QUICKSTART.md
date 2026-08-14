# 🚀 Quick Start Guide

## Installation (3 steps)

### 1. Install Dependencies
```cmd
npm install
```

### 2. Start Server
```cmd
npm start
```

### 3. Open Browser
Navigate to: **http://localhost:3000**

---

## 🔐 Login Credentials

### Admin Portal (Direct URL - Keep Confidential)
- URL: **http://localhost:3000/admin-login.html**
- Email: `admin@welfare.org`
- Password: `Admin@1234`

### Staff Portal (Direct URL)
- URL: **http://localhost:3000/staff-login.html**
- Create staff accounts through Admin Portal first

**🔒 Security Note:** Portal URLs are intentionally separated for security. The admin portal URL should be kept confidential and not shared with staff members. Users must navigate directly to their respective portal URLs.

---

## 📋 First Steps After Installation

### As Administrator:

1. **Login to Admin Portal**
   - Use default credentials above
   - **IMPORTANT:** Change password immediately!

2. **Create Staff Accounts**
   - Go to "Staff Management"
   - Click "+ Create Staff"
   - Fill in staff details (staff number, email, password, name, etc.)

3. **Configure System Settings**
   - Go to "Settings"
   - Set default interest rate (e.g., 10%)
   - Set default loan term (e.g., 12 months)

4. **Record Initial Contributions** (optional)
   - Go to "Contributions"
   - Select staff member
   - Enter month (YYYY-MM format) and amount

### As Staff Member:

1. **Login to Staff Portal**
   - Get credentials from administrator
   - URL: http://localhost:3000/staff-login.html

2. **Complete Profile**
   - Click "My Profile"
   - Fill in all personal details
   - Add beneficiaries (up to 4, must total 100%)

3. **Apply for Loan** (if needed)
   - Go to "Loans"
   - Click "+ Apply for Loan"
   - Select category, enter amount, rate, term
   - Wait for admin approval

4. **View Financial Status**
   - Check "Overview" for summary
   - Check "My Ledger" for detailed calculations

---

## 🎯 Common Tasks

### Admin: Approve a Loan
1. Go to "Pending Loan Applications"
2. Review loan details
3. Click "✅ Approve" or "❌ Reject"

### Admin: Record Monthly Contribution
1. Go to "Contributions"
2. Select staff member
3. Enter month (YYYY-MM) and amount
4. Click "💾 Record"

### Admin: Record Loan Repayment
1. Go to "Loans Management"
2. Select staff member (loads their active loans)
3. Select the specific loan
4. Enter repayment amount, type (recovery/refund), and month
5. Click "💾 Record"

### Staff: Check Accrued Benefit
1. Go to "My Ledger"
2. View "Accrued Benefit" and "Revised Accrued Benefit"
3. See detailed formula calculations

---

## 🔧 Troubleshooting

### "Port 3000 already in use"
```cmd
# Option 1: Kill the process
netstat -ano | findstr :3000
taskkill /PID <PID_NUMBER> /F

# Option 2: Change port in .env
# Edit .env and change: PORT=3001
```

### "Cannot find module"
```cmd
# Reinstall dependencies
del /s /q node_modules
npm install
```

### "Database locked"
```cmd
# Stop server, delete database lock files
del database\*.db-shm
del database\*.db-wal
npm start
```

### Forgot admin password
```cmd
# Delete database and restart (WARNING: loses all data)
del database\welfare.db
npm start
```

---

## 📊 Sample Workflow

### Complete Loan Cycle Example:

1. **Staff applies for loan**
   - Category: Emergency
   - Amount: ₦50,000
   - Interest: 10%
   - Term: 12 months
   - System calculates: Loan to receive = ₦55,000

2. **Admin approves loan**
   - Reviews application in "Pending Loans"
   - Clicks "✅ Approve"
   - Loan status → Active

3. **Admin records monthly repayments**
   - Records ₦5,000/month recovery
   - After 11 months of repayments
   - Loan balance reduces from ₦55,000 → ₦0
   - Loan status → Closed

4. **Staff views financial impact**
   - Loan balance appears in "My Ledger"
   - Revised Accrued Benefit = Accrued Benefit - Loan Balance
   - Financial calculations update automatically

---

## 🎨 UI Tips

- **Navigation**: Click menu items in left sidebar
- **Modals**: Click outside or "×" to close
- **Tables**: Scroll horizontally on mobile
- **Validation**: Required fields marked with *
- **Notifications**: Toast messages appear top-right
- **Status Badges**: Color-coded (green=active, orange=pending, red=rejected/closed)

---

## 📞 Need Help?

- Check **README.md** for detailed documentation
- Review API endpoints in README
- Check browser console (F12) for errors
- Verify network requests in DevTools

---

## ✅ System Status Checks

### Health Check
1. Server running? → Check console for "🚀 Staff Welfare Scheme running"
2. Database created? → Check `database/welfare.db` exists
3. Admin account? → Should see "✅ Default admin created" on first run

### Login Check
- Can access login pages? → URLs should load without errors
- Can authenticate? → Check JWT token in localStorage after login
- Can navigate? → Dashboard should load after successful login

---

**Happy Managing! 🎉**
