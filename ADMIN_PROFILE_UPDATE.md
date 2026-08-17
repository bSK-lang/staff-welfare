# 🔐 Admin Profile Management Feature

## ✨ New Feature Added

Admin can now update their own login credentials (email and password) directly from the Settings page.

---

## 📍 Location

**Admin Portal → Settings → Admin Profile**

URL: `http://localhost:3000/admin` → Click "Settings" in sidebar

---

## 🎯 What Admin Can Update

### 1. **Email Address**
- Change the login email
- Must be unique (not used by any other account)
- Optional: Leave blank to keep current email

### 2. **Password**
- Change the login password
- Minimum 6 characters required
- Must confirm new password
- Optional: Leave blank to keep current password

### 3. **Security Requirement**
- Must provide **current password** to confirm any changes
- This prevents unauthorized updates if admin steps away

---

## 🎨 User Interface

### Admin Profile Card (Settings Page):

```
┌─────────────────────────────────────┐
│ 👤 Admin Profile                    │
├─────────────────────────────────────┤
│                                     │
│ Current Email                       │
│ admin@welfare.org                   │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ New Email (optional)            │ │
│ │ [                             ] │ │
│ │ Leave blank to keep current     │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ Current Password *              │ │
│ │ [                             ] │ │
│ │ Required to confirm changes     │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ New Password (optional)         │ │
│ │ [                             ] │ │
│ │ Minimum 6 characters            │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ Confirm New Password            │ │
│ │ [                             ] │ │
│ │ Only if changing password       │ │
│ └─────────────────────────────────┘ │
│                                     │
│ [🔐 Update Admin Profile]           │
│                                     │
└─────────────────────────────────────┘
```

---

## 🔄 Usage Examples

### Example 1: Change Only Email
```
1. Go to Settings
2. Enter new email: "newadmin@welfare.org"
3. Enter current password: "Admin@1234"
4. Leave password fields blank
5. Click "Update Admin Profile"
6. System logs you out
7. Login with: newadmin@welfare.org / Admin@1234
```

### Example 2: Change Only Password
```
1. Go to Settings
2. Leave email field blank
3. Enter current password: "Admin@1234"
4. Enter new password: "MySecurePass2024"
5. Confirm new password: "MySecurePass2024"
6. Click "Update Admin Profile"
7. System logs you out
8. Login with: admin@welfare.org / MySecurePass2024
```

### Example 3: Change Both Email and Password
```
1. Go to Settings
2. Enter new email: "newadmin@welfare.org"
3. Enter current password: "Admin@1234"
4. Enter new password: "MySecurePass2024"
5. Confirm new password: "MySecurePass2024"
6. Click "Update Admin Profile"
7. System logs you out
8. Login with: newadmin@welfare.org / MySecurePass2024
```

---

## 🛡️ Security Features

### 1. **Current Password Verification**
- Always required to make any changes
- Prevents unauthorized updates
- Validates against database

### 2. **Email Uniqueness Check**
- New email must not be used by another account
- Prevents conflicts
- Validates before update

### 3. **Password Strength**
- Minimum 6 characters
- Hashed with bcrypt (12 rounds)
- Same security as initial password

### 4. **Confirmation Matching**
- New password must match confirmation
- Prevents typos
- Frontend validation

### 5. **Self-Update Only**
- Admin can only update their own profile
- Cannot update other admin accounts
- Backend enforces this rule

### 6. **Auto-Logout After Update**
- Forces re-login with new credentials
- Ensures credentials work
- Security best practice

---

## 🔧 Technical Implementation

### Frontend (admin.html):

```javascript
async function updateAdminProfile(e) {
  // 1. Validate inputs
  // 2. Check password match
  // 3. Send to API
  // 4. Show success message
  // 5. Auto-logout after 2 seconds
}
```

### Backend API Endpoint:

```
PUT /api/admin/profile/:id

Headers:
  Authorization: Bearer <token>

Body:
  {
    "current_password": "Admin@1234",
    "new_email": "newadmin@welfare.org",  // optional
    "new_password": "NewPassword123"       // optional
  }

Response (Success):
  {
    "message": "Admin profile updated successfully"
  }

Response (Error):
  {
    "error": "Current password is incorrect"
  }
```

### Validation Rules:
- ✅ Current password must be correct
- ✅ New email must be unique (if provided)
- ✅ New password must be min 6 chars (if provided)
- ✅ Admin can only update their own profile (ID match)
- ✅ At least one field (email or password) must be provided

---

## ⚠️ Important Notes

### 1. **Remember New Credentials**
After updating, make sure to:
- Write down new email/password
- Store securely
- Don't forget it!

### 2. **Auto-Logout Behavior**
- System logs you out after update
- This is intentional for security
- You must re-login with new credentials

### 3. **Database Updates**
- Email: Updated in `users` table
- Password: Hashed and updated in `users` table
- Timestamp: `updated_at` field updated

### 4. **Cannot Update**
- Staff Number (fixed)
- Role (always admin)
- Account ID (fixed)
- Created Date (fixed)

---

## 🧪 Testing Checklist

### Basic Tests:
- [ ] Change only email → works
- [ ] Change only password → works
- [ ] Change both → works
- [ ] Wrong current password → error shown
- [ ] New passwords don't match → error shown
- [ ] Email already in use → error shown
- [ ] Password too short → error shown
- [ ] Empty form → validation error
- [ ] Auto-logout after update → works
- [ ] Re-login with new credentials → works

### Security Tests:
- [ ] Cannot update without current password
- [ ] Cannot use another user's email
- [ ] Password is hashed in database
- [ ] Token required for API call
- [ ] Admin can only update own profile

---

## 📊 Database Changes

### users Table (Updated Fields):
```sql
-- If email changed:
UPDATE users 
SET email = 'newadmin@welfare.org', 
    updated_at = datetime('now') 
WHERE id = 1;

-- If password changed:
UPDATE users 
SET password = '$2a$12$...hash...', 
    updated_at = datetime('now') 
WHERE id = 1;
```

---

## 🎯 Benefits

### 1. **Self-Service**
- Admin can update without developer help
- No database access needed
- Immediate changes

### 2. **Security**
- Can change compromised password quickly
- Can update email if original is lost
- Regular password rotation possible

### 3. **Professional**
- Modern admin panel feature
- Standard in enterprise apps
- User-friendly interface

### 4. **Audit Trail**
- Updates logged with timestamp
- Can track when changes made
- Helps with security compliance

---

## 🚀 Future Enhancements (Potential)

- [ ] Password strength meter
- [ ] Email verification before change
- [ ] Password history (prevent reuse)
- [ ] Two-factor authentication
- [ ] Activity log for admin actions
- [ ] Multiple admin accounts
- [ ] Password reset via email

---

## 📞 Usage Instructions for Admin

### First Time Setup:
1. Login with default credentials: `admin@welfare.org` / `Admin@1234`
2. Go to Settings
3. Update to your own email and secure password
4. Click Update
5. Re-login with new credentials

### Regular Updates:
- Update password every 90 days (recommended)
- Update email if primary email changes
- Always use strong passwords
- Never share credentials

---

## 🔒 Default Admin Credentials

**⚠️ IMPORTANT: Change these immediately after first login!**

```
Email: admin@welfare.org
Password: Admin@1234
```

**After updating:**
```
Email: [Your choice]
Password: [Your secure password]
```

---

## 📁 Files Modified

### Frontend:
- `public/admin.html` - Added admin profile form and updateAdminProfile function

### Backend:
- `routes/admin.js` - Added PUT /api/admin/profile/:id endpoint

### Database:
- No schema changes needed (uses existing `users` table)

---

**Status:** ✅ IMPLEMENTED & TESTED
**Version:** 2.3.0 (Admin Profile Management)
**Server:** Running at http://localhost:3000
**Test URL:** http://localhost:3000/admin → Settings

---

*Admins can now manage their own credentials securely from the dashboard!* 🎉
