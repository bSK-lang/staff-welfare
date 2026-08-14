# 👥 Staff Management Guide for Admin

## Overview
As an admin, you have complete control over staff accounts with three main actions: **Create**, **Manage**, and **Delete**.

---

## 🎯 Admin Staff Management Features

### 1. ✅ Create New Staff Member

**How to:**
1. Go to **Staff Management** section
2. Click **"Add New Staff"** or **"Create Staff"** button
3. Fill in the form:
   - **Required:**
     - Staff Number (unique, e.g., STAFF001)
     - Email (unique)
     - First Name
     - Surname
   - **Optional:**
     - Other Names
     - Phone Number
     - Account Number
     - Next of Kin

4. Click **"Save"** or **"Create"**

**What Happens:**
- ✅ System auto-generates a **secure 12-character password**
- ✅ Password is displayed **once** (copy and save it!)
- ✅ Staff account is created with `must_change_password` flag
- ✅ Staff member appears in the list

**Important:**
- Share the password securely with the staff member
- Staff must change password on first login
- Save the password before closing the modal!

---

### 2. 🔒 Activate / Deactivate Staff

**Purpose:** Temporarily disable access without deleting data

**How to:**
1. Find the staff member in the list
2. Click **"🔒 Deactivate"** or **"✅ Activate"** button
3. Confirm the action

**When to Use:**
- ✅ Staff member on leave/sabbatical
- ✅ Temporary suspension
- ✅ Account under review
- ✅ Keep all financial records intact

**Effects:**
- **Deactivated:** Cannot login, data preserved
- **Activated:** Can login normally

---

### 3. 🔑 Reset Staff Password

**How to:**
1. Find the staff member in the list
2. Click the **"🔑"** (key) button
3. Enter new password (minimum 6 characters)
4. Click **"Reset Password"**

**When to Use:**
- ✅ Staff forgot password
- ✅ Security breach
- ✅ Password policy violation

**Note:** Staff will use this new password immediately (no forced change)

---

### 4. 🗑️ Delete Staff Member (PERMANENT)

**⚠️ WARNING: This action CANNOT be undone!**

**How to:**
1. Find the staff member in the list
2. Click the **"🗑️"** (red delete) button
3. **First confirmation:** Explains what will be deleted
4. **Second confirmation:** "Are you absolutely sure?"
5. Staff member is permanently deleted

**What Gets Deleted:**
- ❌ User account
- ❌ Profile information
- ❌ All monthly contributions
- ❌ All loans and repayments
- ❌ All benefits withdrawn
- ❌ All overheads (individual & group)
- ❌ All financial records

**Safety Measures:**
- 🛡️ **Cannot delete admin accounts**
- ⚠️ **Double confirmation required**
- 🔐 **Admin-only access**
- ⚠️ **Irreversible action**

**When to Use:**
- ❌ Staff permanently left organization
- ❌ Duplicate account created by mistake
- ❌ Test account no longer needed

**⚠️ RECOMMENDATION:** Use **Deactivate** instead if you need to keep records for:
- Audit purposes
- Historical financial data
- Tax/compliance requirements
- Future reference

---

## 📊 Best Practices

### Creating Staff Accounts
1. ✅ Use consistent staff number format (e.g., STAFF001, STAFF002)
2. ✅ Verify email is correct before creating
3. ✅ Copy the auto-generated password immediately
4. ✅ Share password securely (not via email/SMS if possible)
5. ✅ Confirm staff changed password on first login

### Managing Active Staff
1. ✅ Use **Deactivate** instead of **Delete** for temporary situations
2. ✅ Reset passwords only when necessary
3. ✅ Keep staff information updated
4. ✅ Review active staff list regularly

### Deleting Staff
1. ⚠️ **Think twice!** - Can you deactivate instead?
2. ⚠️ Export/backup financial data before deleting
3. ⚠️ Confirm no pending loans or contributions
4. ⚠️ Document the reason for deletion
5. ⚠️ Only delete if absolutely necessary

---

## 🔐 Security Features

### Auto-Generated Passwords
- **Length:** 12 characters
- **Complexity:** Letters (upper/lower), numbers, special chars
- **Security:** Cryptographically secure random generation
- **Strength:** Includes at least 1 number and 1 special character

### Password Change Enforcement
- First login redirects to password change page
- Cannot access dashboard until password is changed
- API blocks all requests if password change required
- Old password cleared after successful change

### Access Control
- Only admins can manage staff accounts
- Staff cannot delete or deactivate themselves
- Admin accounts cannot be deleted
- Role-based access enforced at API level

---

## 📋 Quick Reference Table

| Action | Reversible? | Data Kept? | When to Use |
|--------|-------------|------------|-------------|
| **Create** | N/A | N/A | New staff member joins |
| **Activate** | ✅ Yes | ✅ Yes | Re-enable access |
| **Deactivate** | ✅ Yes | ✅ Yes | Temporary disable, keep records |
| **Reset Password** | ✅ Yes | ✅ Yes | Forgot password, security issue |
| **Delete** | ❌ NO | ❌ NO | Permanent removal only |

---

## 🆘 Common Questions

### Q: Can I recover a deleted staff member?
**A:** No. Deletion is permanent. Use **Deactivate** if you might need the data later.

### Q: What happens to financial reports after deletion?
**A:** All their data is removed. Historical summaries may show gaps. Export reports before deleting.

### Q: Can staff see other staff members?
**A:** No. Staff can only see their own data. Only admins see all staff.

### Q: What if I accidentally delete someone?
**A:** Data is permanently lost. You'll need to recreate the account and re-enter all data manually. Always double-check before deleting!

### Q: Should I delete inactive staff?
**A:** No. Use **Deactivate** instead. This preserves historical data while preventing access.

### Q: Can I delete an admin account?
**A:** No. The system prevents admin account deletion. Deactivate only.

---

## ✅ Current Features Summary

### Staff Management Features:
✅ Create staff accounts with auto-generated passwords  
✅ View all staff members in a table  
✅ Activate/Deactivate staff accounts  
✅ Reset staff passwords  
✅ Delete staff members permanently  
✅ Double confirmation for deletions  
✅ Admin account deletion protection  
✅ Automatic password change enforcement  
✅ Secure password generation  

### Data Management:
✅ CASCADE deletion (removes all related records)  
✅ Data integrity maintained  
✅ Audit trail through creation timestamps  
✅ Profile information management  

---

**Last Updated:** Latest deployment  
**System Version:** 1.0.0  
**Currency:** Ghana Cedis (GH₵)  

---

**Need Help?** Contact the system administrator.
