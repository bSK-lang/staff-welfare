# 🔐 Unified Login Flow - Visual Guide

## 📍 Single Entry Point

```
┌─────────────────────────────────────┐
│  http://localhost:3000/login.html   │
│                                     │
│  🏛️  Staff Welfare Scheme          │
│      Management Portal              │
│                                     │
│  ┌───────────────────────────────┐ │
│  │ Email Address                 │ │
│  │ [your.email@example.com]      │ │
│  └───────────────────────────────┘ │
│                                     │
│  ┌───────────────────────────────┐ │
│  │ Password                      │ │
│  │ [••••••••]                    │ │
│  └───────────────────────────────┘ │
│                                     │
│  ┌───────────────────────────────┐ │
│  │       Sign In                 │ │
│  └───────────────────────────────┘ │
└─────────────────────────────────────┘
```

---

## 🔄 Authentication Flow

```
┌──────────────┐
│   Browser    │
│              │
│ User enters  │
│ credentials  │
└──────┬───────┘
       │
       │ POST /api/auth/login
       │ { email, password }
       ↓
┌──────────────────────────────┐
│   Backend (routes/auth.js)   │
│                              │
│ 1. Find user by email        │
│ 2. Validate password         │
│ 3. Check is_active           │
│ 4. Generate JWT token        │
│ 5. Return user + token       │
└──────┬───────────────────────┘
       │
       │ Response:
       │ {
       │   token: "...",
       │   must_change_password: false,
       │   user: {
       │     role: "admin" | "staff",
       │     ...
       │   }
       │ }
       ↓
┌──────────────────────────────┐
│   Frontend (login.html)      │
│                              │
│ Check must_change_password   │
└──────┬───────────────────────┘
       │
       ├──── Yes ────┐
       │             ↓
       │    /change-password-required.html
       │
       └──── No ─────┐
                     │
        ┌────────────┴────────────┐
        │                         │
    role = "admin"           role = "staff"
        │                         │
        ↓                         ↓
   /admin.html              /staff.html
        │                         │
        │                         │
   ┌────┴────┐              ┌────┴────┐
   │  Admin  │              │  Staff  │
   │ Portal  │              │ Portal  │
   └─────────┘              └─────────┘
```

---

## 🎯 Role Detection

### How It Works:

```javascript
// Backend determines role from database
SELECT * FROM users WHERE email = ?
// Returns user with role: 'admin' or 'staff'

// Frontend redirects based on role
if (data.user.role === 'admin') {
  window.location.href = '/admin.html';
} else {
  window.location.href = '/staff.html';
}
```

### Example Scenarios:

#### Scenario 1: Admin Login
```
1. Email: admin@welfare.org
2. Password: Admin@1234
3. Database: Found user with role='admin'
4. Backend: Returns { user: { role: 'admin', ... } }
5. Frontend: Redirects to /admin.html
6. Result: ✅ Admin Dashboard
```

#### Scenario 2: Staff Login
```
1. Email: john.doe@company.com
2. Password: staff_password
3. Database: Found user with role='staff'
4. Backend: Returns { user: { role: 'staff', ... } }
5. Frontend: Redirects to /staff.html
6. Result: ✅ Staff Dashboard
```

#### Scenario 3: First-Time Staff Login
```
1. Email: jane.smith@company.com
2. Password: TempPass123!
3. Database: Found user with role='staff', must_change_password=1
4. Backend: Returns { must_change_password: true, ... }
5. Frontend: Redirects to /change-password-required.html
6. Result: ✅ Password Change Page
```

#### Scenario 4: Invalid Credentials
```
1. Email: wrong@email.com
2. Password: wrong_password
3. Database: No user found OR password mismatch
4. Backend: Returns 401 error
5. Frontend: Shows "Invalid email or password"
6. Result: ❌ Error message displayed
```

---

## 🚪 Entry Points

### All roads lead to the unified login:

```
┌─────────────────────────────────┐
│  http://localhost:3000          │  ──────┐
└─────────────────────────────────┘        │
                                           │
┌─────────────────────────────────┐        │
│  /index.html                    │  ──────┤
└─────────────────────────────────┘        │
                                           │
┌─────────────────────────────────┐        │
│  /admin.html (no auth)          │  ──────┤
└─────────────────────────────────┘        │
                                           │    Auto-Redirect
┌─────────────────────────────────┐        ├───────────────────►
│  /staff.html (no auth)          │  ──────┤
└─────────────────────────────────┘        │
                                           │
┌─────────────────────────────────┐        │
│  401/403 API errors             │  ──────┤
└─────────────────────────────────┘        │
                                           │
┌─────────────────────────────────┐        │
│  Logout button clicked          │  ──────┘
└─────────────────────────────────┘
                 │
                 │
                 ↓
┌─────────────────────────────────┐
│  /login.html                    │
│  (Unified Login Portal)         │
└─────────────────────────────────┘
```

---

## 🔐 Security Checkpoints

### 1. Login Validation
```
┌─────────────────┐
│  User submits   │
│   credentials   │
└────────┬────────┘
         │
         ↓
┌─────────────────────────┐
│  Backend validates:     │
│  • Email exists?        │  ──── No ──→ 401 Error
│  • Password correct?    │  ──── No ──→ 401 Error
│  • Account active?      │  ──── No ──→ 403 Error
└────────┬────────────────┘
         │
         Yes
         ↓
   Generate JWT Token
```

### 2. Page Access Control
```
┌──────────────────┐
│  User visits     │
│  protected page  │
└────────┬─────────┘
         │
         ↓
┌─────────────────────────┐
│  Check localStorage:    │
│  • Token exists?        │  ──── No ──→ Redirect to /login.html
│  • Token valid?         │  ──── No ──→ Redirect to /login.html
│  • Correct role?        │  ──── No ──→ Redirect to /login.html
└────────┬────────────────┘
         │
         Yes
         ↓
   Allow access to page
```

### 3. API Request Validation
```
┌──────────────────┐
│  Frontend makes  │
│   API request    │
└────────┬─────────┘
         │
         │ Authorization: Bearer <token>
         ↓
┌─────────────────────────┐
│  Backend middleware:    │
│  • Token present?       │  ──── No ──→ 401 Error → /login.html
│  • Token valid?         │  ──── No ──→ 401 Error → /login.html
│  • Token expired?       │  ──── Yes ─→ 401 Error → /login.html
│  • Correct role?        │  ──── No ──→ 403 Error → /login.html
└────────┬────────────────┘
         │
         Yes
         ↓
   Process API request
```

---

## 📱 User Journey Examples

### Journey 1: New Admin User
```
1. 🌐 Visit http://localhost:3000
2. 🔄 Auto-redirect to /login.html
3. 📝 Enter: admin@welfare.org / Admin@1234
4. 🔐 Backend validates & returns admin role
5. 🎯 Redirect to /admin.html
6. 📊 View admin dashboard
7. 👤 Create staff accounts
8. 🚪 Logout → back to /login.html
```

### Journey 2: Staff Member (First Login)
```
1. 📧 Receive email with credentials
2. 🌐 Visit http://localhost:3000/login.html
3. 📝 Enter email + temporary password
4. 🔐 Backend validates & sees must_change_password=true
5. 🔑 Redirect to /change-password-required.html
6. 🆕 Enter current + new password
7. ✅ Password updated
8. 🎯 Redirect to /staff.html
9. 📊 View staff dashboard
```

### Journey 3: Returning Staff User
```
1. 🌐 Visit http://localhost:3000
2. 🔄 Auto-redirect to /login.html
3. 📝 Enter email + password (already changed)
4. 🔐 Backend validates
5. 🎯 Redirect to /staff.html
6. 📊 View dashboard, check loans, contributions
7. 💰 Apply for a loan
8. 🚪 Logout when done
```

### Journey 4: Session Expiry
```
1. 👤 User logged in, viewing dashboard
2. ⏰ Session expires (token timeout)
3. 🔄 User clicks button or refreshes page
4. 🚫 API returns 401 Unauthorized
5. 🔄 Auto-redirect to /login.html
6. 📝 Re-enter credentials
7. ✅ Login again
```

---

## 🎨 Design Philosophy

### Before (Separated):
```
         Staff Users          Admin Users
              │                   │
              ↓                   ↓
    /staff-login.html    /admin-login.html
              │                   │
         Confusing!          Which one?
```

### After (Unified):
```
         All Users
              │
              ↓
        /login.html
              │
     One simple choice!
```

### Benefits:
- ✅ Single URL to share
- ✅ No role confusion
- ✅ Automatic routing
- ✅ Professional appearance
- ✅ Easier maintenance
- ✅ Same security level

---

## 🔧 Technical Details

### Request/Response Format

**Login Request:**
```json
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

**Success Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "must_change_password": false,
  "user": {
    "id": 1,
    "staff_number": "STF001",
    "email": "user@example.com",
    "role": "staff",
    "name": "John Doe"
  }
}
```

**Error Response:**
```json
{
  "error": "Invalid email or password"
}
```

### Token Storage:
```javascript
// Stored in localStorage
localStorage.setItem('wf_token', response.token);
localStorage.setItem('wf_user', JSON.stringify(response.user));

// Retrieved for API calls
const token = localStorage.getItem('wf_token');
headers['Authorization'] = `Bearer ${token}`;
```

---

## 🎯 Testing Checklist

### ✅ Basic Login Flow
- [ ] Visit /login.html
- [ ] See unified login form
- [ ] Enter admin credentials
- [ ] Verify redirect to /admin.html
- [ ] Logout
- [ ] Enter staff credentials
- [ ] Verify redirect to /staff.html

### ✅ Error Handling
- [ ] Try invalid email → see error
- [ ] Try wrong password → see error
- [ ] Try deactivated account → see error
- [ ] Test with empty fields → see validation

### ✅ Session Management
- [ ] Login successfully
- [ ] Close browser
- [ ] Reopen → still logged in
- [ ] Wait for token expiry
- [ ] Try action → redirect to login

### ✅ Password Change Flow
- [ ] Create new staff with temp password
- [ ] Login with temp password
- [ ] Redirect to password change page
- [ ] Change password
- [ ] Verify redirect to staff dashboard

### ✅ Navigation
- [ ] Visit / → redirect to /login.html
- [ ] Visit /admin.html (no auth) → redirect to /login.html
- [ ] Visit /staff.html (no auth) → redirect to /login.html
- [ ] Login → access pages normally

---

**Status:** ✅ Fully Implemented & Tested
**Server:** Running at http://localhost:3000
**Login URL:** http://localhost:3000/login.html

---

*One login page. All users. Seamless experience.* 🎯
