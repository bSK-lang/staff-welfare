# Transactional Email System - Complete Guide

## Overview

Automated email notification system using **Resend** with custom domain `rmustaffwelfarefund.com`.

---

## ✅ Implemented Email Workflows

### 1. **Application Submission Confirmation**

**Trigger:** User submits membership application via `/apply` page

**Endpoint:** `POST /api/applications`

**Flow:**
1. Application saved to `membership_applications` table
2. Reference number generated (e.g., `RSWF-2024-12345`)
3. Confirmation email sent automatically

**Email Details:**
- **From:** `noreply@rmustaffwelfarefund.com`
- **Subject:** RMU Staff Welfare Fund - Application Received
- **Template:** Blue gradient header with success checkmark
- **Content:**
  - Personalized greeting with applicant's full name
  - Reference number in highlighted box
  - Confirmation that application is under review
  - Expected review timeline (3-5 business days)
  - Non-blocking: Application saves even if email fails

**Code Location:** `routes/applications.js` (line ~132)

---

### 2. **Application Approval with Credentials**

**Trigger:** Admin approves application in admin panel

**Endpoint:** `PUT /api/admin/applications/:id/approve`

**Flow:**
1. Generate sequential Welfare ID (RMUSWF001, RMUSWF002, etc.)
2. Create user account with `email` as username
3. Hash temporary password `password123` using bcrypt (12 salt rounds)
4. Set `must_change_password = 1` flag
5. Create profile record
6. Update application status to 'approved'
7. Send approval email with credentials

**Email Details:**
- **From:** `support@rmustaffwelfarefund.com`
- **Subject:** Application Approved - Welcome to RMU Staff Welfare Fund
- **Template:** Green gradient header with celebration emoji
- **Content:**
  - Congratulations message
  - **Login credentials box:**
    - Email/Username
    - Temporary password: `password123`
  - Link to member login portal
  - **IMPORTANT NOTICE:** Must change password on first login
  - **Deduction Notice:** Monthly contributions deducted on 25th
  - Step-by-step next steps guide
  - Welcome message from team

**Code Location:** `routes/admin.js` (line ~1263)

**Database Changes:**
```sql
-- User account created
INSERT INTO users (staff_number, email, password, role, must_change_password)
VALUES ('RMUSWF001', 'user@example.com', '$2a$12$...', 'staff', 1);

-- Profile created
INSERT INTO profiles (user_id, surname, first_name, ...)
VALUES (...);

-- Application updated
UPDATE membership_applications 
SET status = 'approved', reviewed_at = NOW()
WHERE id = ?;
```

---

### 3. **Password Reset OTP**

**Trigger:** User clicks "Forgot Password?" on login page

**Endpoint:** `POST /api/auth/send-otp`

**Flow:**
1. Verify email, staff ID, and welfare ID match
2. Generate 6-digit OTP code
3. Hash OTP with bcrypt (10 salt rounds)
4. Save OTP hash and expiration (current time + 10 minutes)
5. Send OTP email

**Email Details:**
- **From:** `security@rmustaffwelfarefund.com`
- **Subject:** Your Password Reset Verification Code
- **Template:** Red gradient header with security icon
- **Content:**
  - Personalized greeting
  - Large 6-digit OTP code (monospace font)
  - 10-minute expiration warning
  - Security notice about unauthorized requests
  - Instructions for requesting new code

**Code Location:** `routes/auth.js` (password reset flow)

**Database Schema:**
```sql
-- OTP fields in users table
reset_otp_hash TEXT,              -- Hashed OTP
reset_otp_expires_at TIMESTAMP    -- Expiration time
```

---

## 📧 Email Sender Addresses

All emails use custom domain: `rmustaffwelfarefund.com`

| Sender | Purpose | Workflows |
|--------|---------|-----------|
| `noreply@rmustaffwelfarefund.com` | Automated confirmations | Application submission |
| `support@rmustaffwelfarefund.com` | User support | Application approval, welcome emails |
| `security@rmustaffwelfarefund.com` | Security notifications | Password reset OTP |

---

## 🎨 Email Templates

All templates feature:
- ✅ **Responsive HTML** with inline CSS
- ✅ **Mobile-optimized** layout (max-width: 600px)
- ✅ **Branded gradients:**
  - Blue (#1e3a8a → #3b82f6) - Confirmations
  - Green (#15803d → #16a34a) - Approvals
  - Red (#7c2d12 → #dc2626) - Security
- ✅ **Professional typography** (system fonts)
- ✅ **Plain text fallbacks** for all emails
- ✅ **High contrast** for accessibility
- ✅ **Clear call-to-action buttons**

### Template Structure:
```html
<table> <!-- Outer container -->
  <tr>
    <td> <!-- Header with gradient -->
    <td> <!-- Body content -->
    <td> <!-- Footer with branding -->
  </tr>
</table>
```

---

## ⚙️ Technical Implementation

### Email Service Architecture

**File:** `services/emailService.js`

```javascript
const { Resend } = require('resend');
const resend = new Resend(process.env.RESEND_API_KEY);

const SENDER_EMAILS = {
  noreply: 'noreply@rmustaffwelfarefund.com',
  support: 'support@rmustaffwelfarefund.com',
  security: 'security@rmustaffwelfarefund.com'
};
```

### Exported Functions:

1. **`sendApplicationConfirmation(email, fullName, referenceNumber)`**
   - Sends submission confirmation
   - Returns: Resend API response object

2. **`sendApplicationApproval(email, fullName, tempPassword, loginUrl)`**
   - Sends approval with credentials
   - Returns: Resend API response object

3. **`sendPasswordResetOTP(email, fullName, otpCode)`**
   - Sends 6-digit OTP
   - Returns: Resend API response object

4. **`sendPasswordResetConfirmation(email, fullName)`**
   - Sends password change confirmation
   - Returns: Resend API response object

### Error Handling:

All email functions are **non-blocking**:
```javascript
try {
  await sendApplicationConfirmation(email, fullName, refNumber);
  console.log('✅ Email sent');
} catch (emailError) {
  console.error('⚠️  Email failed (non-critical):', emailError.message);
  // Continue execution - core functionality not affected
}
```

**Rationale:** Application submissions and approvals should succeed even if email service is down.

---

## 🔧 Configuration

### Environment Variables

Required in `.env` and Vercel:

```bash
RESEND_API_KEY=re_your_actual_api_key_here
```

### Domain Verification (Critical!)

**Current Status:** Using custom domain `rmustaffwelfarefund.com`

**⚠️  MUST VERIFY DOMAIN** before emails will send from custom addresses.

#### Steps to Verify Domain:

1. **Go to Resend Dashboard:**
   - https://resend.com/domains
   - Click "Add Domain"

2. **Add Domain:**
   - Enter: `rmustaffwelfarefund.com`
   - Click "Add"

3. **Add DNS Records:**

   Resend will provide DNS records like:

   ```
   Type: TXT
   Name: @
   Value: resend-verify=xxxxxxxxx
   
   Type: MX
   Name: @
   Priority: 10
   Value: mx1.resend.com
   
   Type: MX
   Name: @
   Priority: 20
   Value: mx2.resend.com
   
   Type: TXT
   Name: resend._domainkey
   Value: p=MIGfMA0GCSqG... (DKIM key)
   ```

4. **Update Namecheap DNS:**
   - Log in to Namecheap
   - Go to Domain List → Manage → Advanced DNS
   - Add each record provided by Resend
   - Save changes

5. **Wait for Verification:**
   - DNS propagation: 24-48 hours
   - Resend will auto-verify once records propagate
   - Check status in Resend dashboard

6. **Test Email Delivery:**
   - Once verified, test each workflow
   - Check spam folder if not received

---

## 🧪 Testing

### Test Application Submission:

1. Go to `/apply`
2. Fill out membership application
3. Submit form
4. Check email inbox for confirmation
5. Note reference number

### Test Application Approval:

1. Log in as admin
2. Go to Applications section
3. Find pending application
4. Click "Approve"
5. Check applicant's email for welcome message
6. Verify credentials work on login page

### Test Password Reset:

1. Go to `/login`
2. Click "Forgot Password?"
3. Enter email, staff ID, welfare ID
4. Click "Send OTP"
5. Check email for 6-digit code
6. Enter OTP and new password
7. Verify login with new password

---

## 📊 Email Delivery Monitoring

### Check Resend Dashboard:

1. Go to: https://resend.com/emails
2. View sent emails list
3. Check delivery status:
   - ✅ **Delivered** - Successfully sent
   - ⏳ **Pending** - In queue
   - ❌ **Failed** - Error occurred

### Common Failure Reasons:

1. **Domain Not Verified**
   - Solution: Complete domain verification steps

2. **Invalid Recipient Email**
   - Solution: Validate email format before sending

3. **Rate Limit Exceeded**
   - Free tier: 100 emails/day
   - Solution: Upgrade Resend plan

4. **API Key Invalid**
   - Solution: Regenerate API key in Resend dashboard

---

## 🔐 Security Features

### Password Handling:
- ✅ Temporary passwords hashed with bcrypt (12 salt rounds)
- ✅ `must_change_password` flag enforced
- ✅ OTP codes hashed before storage (10 salt rounds)
- ✅ 10-minute OTP expiration

### Email Security:
- ✅ No sensitive data in email subjects
- ✅ Temporary passwords only sent once
- ✅ Security warnings in all emails
- ✅ Clear instructions for users

### Anti-Abuse:
- ✅ Rate limiting on auth endpoints
- ✅ OTP expiration enforced
- ✅ Expired OTPs auto-cleared
- ✅ Application status validation (no duplicate approvals)

---

## 📝 Email Content Guidelines

### Subject Lines:
- ✅ Clear and specific
- ✅ Include system name (RMU Staff Welfare Fund)
- ✅ Action-oriented
- ✅ Under 60 characters

### Body Content:
- ✅ Personalized greeting
- ✅ Clear call-to-action
- ✅ Important info highlighted
- ✅ Professional tone
- ✅ Mobile-friendly formatting

### Footer:
- ✅ System name
- ✅ "Do not reply" notice
- ✅ Consistent branding

---

## 🚀 Deployment Checklist

- [x] Resend API key added to local `.env`
- [x] Resend API key added to Vercel environment
- [ ] Domain `rmustaffwelfarefund.com` verified in Resend
- [ ] DNS records added to Namecheap
- [ ] Test all three email workflows
- [ ] Monitor delivery in Resend dashboard
- [ ] Check spam folders
- [ ] Update documentation if needed

---

## 🆘 Troubleshooting

### Emails Not Sending:

**Check 1: API Key**
```bash
# Verify environment variable is set
echo $RESEND_API_KEY  # Should show: re_...
```

**Check 2: Domain Status**
- Go to Resend dashboard → Domains
- Status should show "Verified" with green checkmark

**Check 3: Server Logs**
```
✅ Application confirmation email sent
✅ Approval email sent
⚠️  Failed to send email (non-critical): Domain not verified
```

**Check 4: Resend Dashboard**
- View email logs
- Check for errors
- Verify delivery status

### Common Errors:

**"Domain not verified"**
- Complete domain verification steps
- Wait 24-48 hours for DNS propagation

**"Email service not configured"**
- Check RESEND_API_KEY is set
- Restart server after adding env variable

**"Failed to send verification email"**
- Check API key is valid
- Check internet connectivity
- Check Resend service status

---

## 📈 Future Enhancements

Potential additions:

- [ ] **Contribution Reminder Emails** (before 25th)
- [ ] **Loan Application Status Updates**
- [ ] **Monthly Statement Emails**
- [ ] **Birthday/Anniversary Greetings**
- [ ] **Benefit Withdrawal Confirmations**
- [ ] **Account Activity Notifications**
- [ ] **Admin Digest Emails**
- [ ] **Email Preference Center**

---

## 📚 References

- **Resend Docs:** https://resend.com/docs
- **Email Best Practices:** https://resend.com/docs/send-with-nodejs
- **Domain Verification:** https://resend.com/docs/domain-verification
- **HTML Email Guidelines:** https://www.campaignmonitor.com/css/

---

**Last Updated:** December 2024  
**Version:** 1.0.0  
**Status:** Production Ready (pending domain verification)
