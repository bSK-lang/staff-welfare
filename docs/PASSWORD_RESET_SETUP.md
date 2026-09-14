# Password Reset System - Setup Guide

## Overview

A complete, production-ready OTP-based password reset system integrated with Resend email service.

---

## Features

✅ **Two-Step Verification Flow**
- Step 1: User provides Email, Staff ID, and Welfare ID
- Step 2: System sends OTP via email, user enters OTP and new password

✅ **Security**
- OTP hashed with bcrypt before storage
- 10-minute expiration window
- Expired OTPs automatically cleared
- Generic error messages (no information leakage)

✅ **Professional Email Templates**
- Branded HTML emails with RMU styling
- Clear OTP display in monospace font
- Security warnings and expiration notices
- Mobile-responsive design

✅ **User Experience**
- Clear visual progression between steps
- Resend OTP option
- Password confirmation validation
- Success/error feedback at each step

---

## Setup Instructions

### 1. Get Resend API Key

1. Go to [resend.com](https://resend.com)
2. Create a free account (100 emails/day on free tier)
3. Navigate to **API Keys** section
4. Create a new API key
5. Copy the API key

### 2. Add to Environment Variables

**For Local Development:**

Edit your `.env` file:

```bash
RESEND_API_KEY=re_your_actual_api_key_here
```

**For Vercel Deployment:**

1. Go to your Vercel project dashboard
2. Navigate to **Settings** → **Environment Variables**
3. Add new variable:
   - **Key**: `RESEND_API_KEY`
   - **Value**: Your Resend API key
   - **Environment**: Production (and Preview if needed)
4. Click **Save**
5. Redeploy your application

### 3. Database Migration

The system automatically adds OTP fields to the `users` table:
- `reset_otp_hash` (TEXT) - Stores hashed OTP
- `reset_otp_expires_at` (TIMESTAMP) - OTP expiration time

**Migration runs automatically** on server start if fields don't exist.

For manual migration (if needed):

**PostgreSQL:**
```sql
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS reset_otp_hash TEXT,
ADD COLUMN IF NOT EXISTS reset_otp_expires_at TIMESTAMP;
```

**SQLite:**
```sql
ALTER TABLE users ADD COLUMN reset_otp_hash TEXT;
ALTER TABLE users ADD COLUMN reset_otp_expires_at TEXT;
```

### 4. Configure Sender Email (Production)

Currently using test email: `onboarding@resend.dev`

**To use your own domain:**

1. **Verify your domain in Resend:**
   - Go to Resend dashboard → **Domains**
   - Click **Add Domain**
   - Enter your domain (e.g., `rmu.edu`)
   - Add DNS records as instructed
   - Wait for verification (usually 24-48 hours)

2. **Update sender email:**
   
   Edit `services/emailService.js`:
   
   ```javascript
   // Before (test email):
   const SENDER_EMAIL = 'onboarding@resend.dev';
   
   // After (your domain):
   const SENDER_EMAIL = 'noreply@rmu.edu';
   // or
   const SENDER_EMAIL = 'welfare@rmu.edu';
   ```

3. **Redeploy** your application

---

## Testing the Flow

### Test User Creation (for testing)

If you need to test with a real user:

```javascript
// In your database or via admin panel
INSERT INTO users (staff_number, email, password, is_active)
VALUES ('RMUSWF001', 'test@example.com', '[hashed_password]', 1);

INSERT INTO profiles (user_id, first_name, surname, employee_id)
VALUES (1, 'John', 'Doe', 'RMU12345');
```

### Test Flow

1. Go to login page: `/login`
2. Click **"Forgot Password?"**
3. **Step 1 - Enter Details:**
   - Email: `test@example.com`
   - Staff ID: `RMU12345`
   - Welfare ID: `RMUSWF001`
   - Click **"Send OTP"**
4. **Check Email:**
   - Open your email inbox
   - Find email from "RMU Staff Welfare Fund"
   - Copy the 6-digit OTP code
5. **Step 2 - Reset Password:**
   - Enter the OTP code
   - Enter new password (min 6 characters)
   - Confirm new password
   - Click **"Reset Password"**
6. **Success:**
   - See success message
   - Click **"Go to Login"**
   - Log in with new password

---

## API Endpoints

### POST /api/auth/send-otp

**Request:**
```json
{
  "email": "user@example.com",
  "staffId": "RMU12345",
  "welfareId": "RMUSWF001"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "OTP sent to your email address. Valid for 10 minutes.",
  "expiresIn": 600
}
```

**Error Response (400):**
```json
{
  "error": "Invalid details provided. Please check your information and try again."
}
```

---

### POST /api/auth/reset-password

**Request:**
```json
{
  "email": "user@example.com",
  "otp": "123456",
  "newPassword": "newSecurePassword123"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Password reset successfully. You can now log in with your new password."
}
```

**Error Responses:**

**Invalid/Expired OTP (400):**
```json
{
  "error": "Invalid OTP. Please check and try again."
}
```

**Expired OTP (400):**
```json
{
  "error": "OTP has expired. Please request a new one."
}
```

---

## Email Templates

### OTP Email

**Subject:** Password Reset - OTP Verification Code

**Content:**
- Branded header with gradient background
- User's name
- Large, centered 6-digit OTP code
- 10-minute expiration notice
- Security warning
- Professional footer

### Confirmation Email

**Subject:** Password Successfully Reset

**Content:**
- Success checkmark icon
- Confirmation message
- Security tips
- Contact information if unauthorized

---

## Security Best Practices

✅ **OTP Storage:**
- Never store plain-text OTPs
- Always hash with bcrypt before saving

✅ **Expiration:**
- 10-minute window is industry standard
- Expired OTPs are cleared from database

✅ **Rate Limiting:**
- Consider adding rate limiting to prevent abuse
- Limit OTP requests per email (e.g., 3 per hour)

✅ **Error Messages:**
- Generic errors don't reveal which field is wrong
- Prevents user enumeration attacks

✅ **HTTPS Only:**
- Always use HTTPS in production
- Vercel provides this automatically

---

## Troubleshooting

### OTP Email Not Received

1. **Check Spam/Junk Folder**
   - Resend emails may be filtered initially

2. **Verify API Key:**
   ```bash
   # Check environment variable is set
   echo $RESEND_API_KEY
   ```

3. **Check Resend Dashboard:**
   - Go to Resend dashboard → **Logs**
   - Check if email was sent successfully

4. **Check Server Logs:**
   ```bash
   # Look for email sending errors
   ✅ OTP email sent successfully
   # or
   ❌ Failed to send OTP email: [error details]
   ```

### OTP Already Expired

- OTP expires in **10 minutes**
- Use "Resend OTP" button to get a new code
- Each new OTP invalidates the previous one

### Password Not Updating

1. **Check OTP is correct:**
   - 6 digits exactly
   - No spaces or special characters

2. **Check password requirements:**
   - Minimum 6 characters
   - Passwords must match

3. **Check database connection:**
   - Verify DATABASE_URL is set correctly
   - Check server logs for database errors

### Identity Verification Fails

All three fields must match **exactly**:
- Email (case-insensitive)
- Staff ID from `profiles.employee_id`
- Welfare ID from `users.staff_number`

Check database records:
```sql
SELECT u.email, u.staff_number, p.employee_id, p.first_name, p.surname
FROM users u
JOIN profiles p ON p.user_id = u.id
WHERE u.email = 'user@example.com';
```

---

## Production Checklist

- [ ] Resend API key added to environment variables
- [ ] Database migration completed (OTP fields added)
- [ ] Test password reset flow end-to-end
- [ ] Verify emails are being received
- [ ] Domain verified in Resend (if using custom domain)
- [ ] Sender email updated in `services/emailService.js`
- [ ] SSL/HTTPS enabled (Vercel handles this)
- [ ] Monitor Resend usage (100 emails/day free tier)
- [ ] Consider upgrading Resend plan for production volume

---

## Architecture

```
┌─────────────────┐
│   User Login    │
│     Page        │
└────────┬────────┘
         │ Click "Forgot Password?"
         ▼
┌─────────────────┐
│  Modal - Step 1 │
│  ─────────────  │
│  • Email        │
│  • Staff ID     │
│  • Welfare ID   │
│  [Send OTP]     │
└────────┬────────┘
         │ POST /api/auth/send-otp
         ▼
┌─────────────────┐
│     Backend     │
│  ──────────────  │
│  1. Verify all  │
│     3 fields    │
│  2. Generate    │
│     6-digit OTP │
│  3. Hash OTP    │
│  4. Save + exp  │
│  5. Send email  │
└────────┬────────┘
         │ Via Resend
         ▼
┌─────────────────┐
│  User's Email   │
│  ──────────────  │
│  "Your OTP:     │
│   123456"       │
└─────────────────┘
         │
         ▼
┌─────────────────┐
│  Modal - Step 2 │
│  ─────────────  │
│  • OTP Code     │
│  • New Password │
│  • Confirm Pass │
│  [Reset]        │
└────────┬────────┘
         │ POST /api/auth/reset-password
         ▼
┌─────────────────┐
│     Backend     │
│  ──────────────  │
│  1. Verify OTP  │
│  2. Check exp   │
│  3. Hash new pw │
│  4. Update DB   │
│  5. Clear OTP   │
│  6. Send conf   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Success Screen │
│  ──────────────  │
│  ✓ Password     │
│    Reset!       │
│  [Go to Login]  │
└─────────────────┘
```

---

## Support

For issues or questions:
- Check server logs for detailed error messages
- Review Resend dashboard for email delivery status
- Verify all environment variables are set correctly
- Ensure database migrations have run successfully

---

## Future Enhancements

Potential improvements for future versions:

- [ ] Rate limiting (prevent OTP spam)
- [ ] SMS OTP option (in addition to email)
- [ ] Account lockout after X failed attempts
- [ ] Admin dashboard to view password reset requests
- [ ] Configurable OTP expiration time
- [ ] Multi-language support for emails
- [ ] Remember browser option
- [ ] Password strength meter on frontend

---

**Last Updated:** December 2024
**Version:** 1.0.0
