# Dual Login System - Staff & Admin Accounts

## Overview

The RMU Staff Welfare system now supports **dual login** functionality. Staff members can have **two separate accounts**:

1. **Staff Account** - Access to staff dashboard (view benefits, apply for loans, check contributions)
2. **Admin Account** - Access to admin dashboard (manage all staff, approve applications, system settings)

Both accounts are independent and use different credentials.

---

## Account Types

### Staff Account (users table)
- **Login with**: Welfare ID (e.g., `RMUSWF001`) OR Email
- **Password**: Staff password (default: `password123`, must change on first login)
- **Access**: Staff Dashboard
- **Endpoint**: `POST /api/auth/login`

### Admin Account (admins table)
- **Login with**: Username (e.g., `john.admin`)
- **Password**: Admin password (separate from staff password)
- **Access**: Admin Dashboard
- **Endpoint**: `POST /api/auth/admin-login`

---

## Database Structure

### Users Table (Staff Accounts)
```sql
users
├── id
├── staff_number (Welfare ID - RMUSWF###)
├── email
├── password
├── is_active
├── must_change_password
├── created_at
└── updated_at
```

### Admins Table (Admin Accounts)
```sql
admins
├── id
├── username (unique, for admin login)
├── email (admin email, can be different from staff email)
├── full_name
├── password (separate from staff password)
├── linked_staff_id (optional - references users.id)
├── is_active
├── must_change_password
├── created_at
└── updated_at
```

---

## Creating Admin Accounts

### Option 1: Create Admin from Existing Staff

**Endpoint**: `POST /api/admin/admins/from-staff/:staffId`

**Request Body**:
```json
{
  "username": "john.admin",
  "password": "SecureAdminPass123!"
}
```

**Response**:
```json
{
  "message": "Admin account created successfully. Staff can now login with both accounts.",
  "admin": {
    "id": 2,
    "username": "john.admin",
    "email": "admin.john@welfare.org",
    "full_name": "John Doe",
    "linked_staff_id": 15
  },
  "info": {
    "staff_login": "Uses their welfare ID/email and staff password",
    "admin_login": "Uses username \"john.admin\" and the new admin password"
  }
}
```

**What happens**:
1. System finds the staff member (ID: 15)
2. Creates a new admin account linked to that staff member
3. Staff keeps their original staff account untouched
4. Staff now has TWO separate login credentials

### Option 2: Create Standalone Admin (Not Linked to Staff)

**Endpoint**: `POST /api/admin/admins`

**Request Body**:
```json
{
  "username": "superadmin",
  "email": "superadmin@welfare.org",
  "full_name": "Super Administrator",
  "password": "AdminPassword123!",
  "linked_staff_id": null
}
```

Use this for pure administrators who don't have staff accounts.

---

## Login Flows

### Staff Login Flow

```
POST /api/auth/login
{
  "email": "RMUSWF015",  // Can use welfare ID or email
  "password": "MyStaffPassword"
}

→ Returns JWT token with { type: "staff", id: 15, staff_number: "RMUSWF015" }
→ Frontend redirects to: /staff/dashboard.html
```

### Admin Login Flow

```
POST /api/auth/admin-login
{
  "username": "john.admin",
  "password": "MyAdminPassword"
}

→ Returns JWT token with { type: "admin", id: 2, username: "john.admin" }
→ Frontend redirects to: /admin/dashboard.html
```

---

## Example Scenario

**John Doe** is a staff member and was just made an admin:

| Account Type | Username/ID | Password | Dashboard Access |
|---|---|---|---|
| Staff | `RMUSWF015` or `john.doe@rmu.edu` | `MyStaffPass123` | Staff Dashboard |
| Admin | `john.admin` | `AdminPass456!` | Admin Dashboard |

**To access staff functions**:
- Goes to login page
- Enters: `RMUSWF015` / `MyStaffPass123`
- Accesses staff dashboard (view own contributions, loans, benefits)

**To access admin functions**:
- Goes to admin login page
- Enters: `john.admin` / `AdminPass456!`
- Accesses admin dashboard (manage all staff, approve applications, system settings)

---

## API Endpoints

### Admin Management

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| GET | `/api/admin/admins` | List all admin accounts | Admin |
| POST | `/api/admin/admins` | Create new standalone admin | Admin |
| POST | `/api/admin/admins/from-staff/:staffId` | Create admin from existing staff | Admin |
| DELETE | `/api/admin/admins/:id` | Deactivate admin account | Admin |

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/login` | Staff login (welfare ID/email) |
| POST | `/api/auth/admin-login` | Admin login (username) |
| POST | `/api/auth/logout` | Logout (both staff & admin) |
| POST | `/api/auth/change-password` | Change password |

---

## Migration from Old System

If you have existing admin users in the `users` table with `role='admin'`, run the migration script:

```bash
node scripts/migrate-admins.js
```

This will:
1. Find all users with `role='admin'`
2. Create corresponding admin accounts in the `admins` table
3. Keep the same password (so they can still login)
4. Generate username from staff_number (e.g., `ADMIN001` → `admin001`)

---

## Security Considerations

1. **Separate Passwords**: Staff and admin accounts have different passwords - if staff password is compromised, admin access remains secure
2. **Separate Sessions**: JWT tokens indicate account type (`type: 'staff'` or `type: 'admin'`)
3. **Role-Based Access**: Middleware checks token type before granting access to endpoints
4. **Audit Logging**: Admin actions are logged separately in `admin_audit_log` table
5. **Last Admin Protection**: Cannot deactivate the last remaining admin account

---

## Frontend Integration

### Login Page Updates

**Staff Login** (`/login.html`):
```javascript
// POST to /api/auth/login
// On success: redirect to /staff/dashboard.html
```

**Admin Login** (`/admin/login.html` - create if doesn't exist):
```javascript
// POST to /api/auth/admin-login
// On success: redirect to /admin/dashboard.html
```

### Token Storage

```javascript
// Store token with type indicator
localStorage.setItem('authToken', token);
localStorage.setItem('accountType', user.type); // 'staff' or 'admin'

// Route protection
if (accountType === 'admin' && !window.location.pathname.startsWith('/admin/')) {
  window.location.href = '/admin/dashboard.html';
}
```

---

## FAQ

**Q: Can a staff member have multiple admin accounts?**  
A: No, one staff member can have only ONE linked admin account.

**Q: What happens if I delete an admin account?**  
A: The admin account is deactivated (not deleted). The linked staff account remains active and unchanged.

**Q: Can admin accounts access staff functions?**  
A: No, admin and staff are separate. If an admin wants staff access, they must login with their staff credentials.

**Q: How do I make a staff member an admin?**  
A: Use the endpoint `POST /api/admin/admins/from-staff/:staffId` with a username and password.

**Q: Can I change an admin password?**  
A: Yes, use `/api/auth/change-password` while logged in with admin token.

---

## Development & Testing

### Test Admin Account Creation

```bash
# Create admin from staff with ID 15
curl -X POST http://localhost:3000/api/admin/admins/from-staff/15 \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "test.admin",
    "password": "TestAdmin123!"
  }'
```

### Default Admin Credentials

After database initialization, default admin is created:
- **Username**: `admin`
- **Password**: `Admin@1234`
- **Access**: Admin Dashboard

---

## Next Steps

1. ✅ Database schema updated with `admins` table
2. ✅ Authentication endpoints created (`/login` and `/admin-login`)
3. ✅ Middleware updated to handle both token types
4. ✅ Admin management endpoints created
5. ⏳ Create separate admin login page UI
6. ⏳ Update admin dashboard to show admin management section
7. ⏳ Test end-to-end dual login flow
8. ⏳ Run migration script on production database
