# Role Management System

## Overview
The Staff Welfare System supports two user roles: **Staff** and **Admin**. Administrators can promote staff members to admin or demote admins back to staff through the admin panel.

## Features

### 1. **Role Assignment**
- Admins can view all users with their current roles
- Role badges display in the staff list:
  - **Admin** (blue badge)
  - **Staff** (gray badge)
- One-click role toggle button in the Actions column

### 2. **Promoting Staff to Admin**

When a staff member is promoted to admin, the system automatically:

#### a) Generates New Admin Credentials
- **Email Format**: `firstname.surname@welfare.org`
  - Example: John Doe becomes `john.doe@welfare.org`
  - Email is automatically generated from the user's profile
  - All lowercase format

#### b) Sets Default Password
- Default password: `password123`
- User MUST change password on first login
- `must_change_password` flag is set to `1`

#### c) Updates User Record
- Role changed from `staff` to `admin`
- Email updated to admin format
- Password reset to default
- Must change password flag enabled

#### d) Displays Credentials
After successful promotion, an alert shows:
```
✅ User promoted to Admin successfully!

📧 Admin Email: firstname.surname@welfare.org
🔑 Default Password: password123

⚠️ IMPORTANT: The user must change this password on first login.

Please inform the new admin of these credentials.
```

### 3. **Demoting Admin to Staff**

When an admin is demoted to staff:
- Role changed from `admin` to `staff`
- **Existing credentials are preserved** (email and password remain unchanged)
- User can continue logging in with their existing staff credentials

### 4. **Security Features**

#### a) Last Admin Protection
- System prevents demoting the last administrator
- Ensures at least one admin always exists
- Error message: "Cannot demote the last administrator. There must be at least one admin."

#### b) Profile Validation
- Cannot promote users without complete profiles
- Requires first name and surname for email generation
- Error message if profile incomplete

#### c) Duplicate Email Prevention
- Checks if generated admin email already exists
- Prevents duplicate admin credentials
- Error message if email conflict detected

#### d) Password Change Enforcement
- New admins must change password on first login
- Redirected to password change page after login
- Cannot access admin panel until password is changed

## Usage Guide

### For System Administrators

#### Promoting a Staff Member to Admin:

1. Navigate to **Staff Management** section in admin panel
2. Locate the staff member in the list
3. Click the **"Make Admin"** button in their row
4. Review the confirmation dialog:
   - Shows new role
   - Explains new credentials will be generated
   - Lists email format and default password
5. Click **OK** to confirm
6. **Important**: Note the generated credentials from the success alert
7. Share the credentials with the new admin securely:
   - Admin Email: `firstname.surname@welfare.org`
   - Default Password: `password123`
8. Inform them to change password on first login

#### Demoting an Admin to Staff:

1. Navigate to **Staff Management** section
2. Locate the admin in the list
3. Click the **"Make Staff"** button in their row
4. Confirm the demotion
5. User's role is changed, but credentials remain the same

### For New Administrators

After being promoted to admin:

1. Navigate to the login page
2. Use your new admin credentials:
   - **Email**: `firstname.surname@welfare.org`
   - **Password**: `password123`
3. You will be redirected to change password page
4. Enter current password: `password123`
5. Choose a new secure password (minimum 6 characters)
6. Confirm new password
7. After successful change, you can access the admin panel

## Technical Details

### Database Changes
When promoting to admin:
```sql
UPDATE users 
SET role = 'admin', 
    email = 'firstname.surname@welfare.org', 
    password = [hashed_password], 
    must_change_password = 1,
    updated_at = datetime('now') 
WHERE id = ?
```

### API Endpoint
**PUT** `/api/admin/staff/:id/change-role`

**Request Body:**
```json
{
  "new_role": "admin"
}
```

**Response (Promotion to Admin):**
```json
{
  "message": "User promoted to admin successfully",
  "new_role": "admin",
  "admin_email": "john.doe@welfare.org",
  "default_password": "password123",
  "must_change_password": true,
  "info": "New admin login credentials have been generated. User must change password on first login."
}
```

**Response (Demotion to Staff):**
```json
{
  "message": "User role changed to staff successfully",
  "new_role": "staff"
}
```

### Email Generation Logic
```javascript
const adminEmail = `${first_name.toLowerCase()}.${surname.toLowerCase()}@welfare.org`;
```

### Password Hashing
```javascript
const hash = bcrypt.hashSync('password123', 12);
```

## Best Practices

### For Administrators:
1. ✅ Always securely communicate new admin credentials
2. ✅ Verify staff profile is complete before promotion
3. ✅ Keep track of admin email addresses
4. ✅ Ensure new admins change their password immediately
5. ✅ Maintain at least 2 admins for system continuity
6. ❌ Never share admin credentials via insecure channels
7. ❌ Don't demote the last admin

### For New Admins:
1. ✅ Change default password immediately
2. ✅ Use a strong password (mix of letters, numbers, symbols)
3. ✅ Keep credentials confidential
4. ✅ Log out after each session
5. ❌ Never share your admin credentials
6. ❌ Don't use easily guessable passwords

## Error Handling

### Common Errors and Solutions:

| Error | Cause | Solution |
|-------|-------|----------|
| "Cannot promote to admin: User profile incomplete" | Missing first name or surname | Update user profile with complete information |
| "Admin email already exists" | Email conflict with existing admin | Check if user already has admin account, or manually resolve conflict |
| "Cannot demote the last administrator" | Attempting to remove last admin | Promote another user to admin first |
| "User not found" | Invalid user ID | Verify user exists in system |

## Login Flow

### Staff Member Login:
```
User enters credentials (staff email/password)
    ↓
System validates credentials
    ↓
Check must_change_password flag
    ↓
If false → Redirect to Staff Dashboard
If true → Redirect to Change Password Page
```

### Admin Login:
```
User enters admin credentials (firstname.surname@welfare.org)
    ↓
System validates credentials
    ↓
Check must_change_password flag
    ↓
If false → Redirect to Admin Panel
If true → Redirect to Change Password Page (forced)
```

## Security Considerations

1. **Password Complexity**: Default password is simple to share but must be changed
2. **Forced Password Change**: New admins cannot skip password change
3. **BCrypt Hashing**: All passwords hashed with 12 rounds
4. **Last Admin Protection**: Prevents system lockout
5. **Email Uniqueness**: Prevents duplicate admin accounts
6. **Session Management**: JWT tokens with 8-hour expiry

## Future Enhancements

Potential improvements for future versions:
- Custom admin email domain configuration
- Password complexity requirements (uppercase, numbers, symbols)
- Multi-factor authentication for admins
- Role-based permissions (super admin, regular admin)
- Audit log for role changes
- Email notifications when promoted to admin
- Temporary admin access (time-limited roles)

## Support

For issues or questions about role management:
1. Check this documentation
2. Review error messages carefully
3. Verify user profiles are complete
4. Contact system administrator
5. Check application logs for detailed errors
