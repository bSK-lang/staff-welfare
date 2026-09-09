# Email Notification System

The RMU Staff Welfare Fund system includes automated email notifications for key workflows using [Resend](https://resend.com) as the email service provider.

## 📧 Notification Types

### 1. Loan Approval Notification

**Trigger:** When an admin approves a loan request  
**Recipient:** Staff member who applied for the loan  
**Endpoint:** `PUT /api/loans/:id/approve`

**Email Content:**
- ✅ Approval confirmation
- 💰 Loan details:
  - Category (Emergency, Long Term, Vehicle, etc.)
  - Approved amount (GHC format with commas)
  - Interest rate (5%-20% based on term)
  - Loan term in months
  - **Monthly Repayment Amount** (primary, emphasized)
  - Total Repayment Amount (secondary)
- 📋 Next steps:
  - Disbursement timeline (3-5 business days)
  - Automatic salary deduction schedule
  - View repayment schedule in Member Portal
- ⚠️ Important reminders about maintaining regular salary payments

**Email Theme:** Green success theme with detailed loan breakdown

---

### 2. Admin Privileges Grant Notification

**Trigger:** When an admin grants administrative access to a staff member  
**Recipient:** Selected staff member  
**Endpoint:** `POST /api/admin/admins`

**Email Content:**
- 👤 Admin access granted confirmation
- ℹ️ Dual account notice (staff account remains intact)
- 🔐 Admin credentials:
  - Admin Username (staff welfare ID lowercase)
  - Temporary Password: `Admin@2026`
  - Admin Login URL
- 🔒 **Password change requirement** on first login
- 📋 Admin responsibilities:
  - Manage member applications and accounts
  - Process loan applications and approvals
  - Monitor contributions and financial records
  - Generate reports and analytics
  - Maintain system security and data integrity

**Email Theme:** Purple/indigo admin theme with credentials box and security notices

---

## 🔧 Configuration

### Environment Variables

Add these to your `.env` file:

```env
# Email Service Configuration (Resend)
RESEND_API_KEY=your_resend_api_key_here

# Base URL for constructing links in emails
BASE_URL=http://localhost:3000
# For production: BASE_URL=https://welfare.yourdomain.com
```

### Getting Your Resend API Key

1. Sign up at [resend.com](https://resend.com)
2. Go to [API Keys](https://resend.com/api-keys)
3. Create a new API key
4. Copy and add to your `.env` file

### Email Sender Configuration

Default sender emails are configured in `services/emailService.js`:

```javascript
const SENDER_EMAILS = {
  noreply: 'noreply@rmustaffwelfarefund.com',
  support: 'support@rmustaffwelfarefund.com',
  security: 'security@rmustaffwelfarefund.com'
};
```

**Important:** 
- For testing, emails will be sent from `onboarding@resend.dev` (Resend's test domain)
- For production, verify your custom domain in the [Resend dashboard](https://resend.com/domains)
- Update the sender emails in `emailService.js` after domain verification

---

## 📝 Implementation Details

### Loan Approval Email Integration

**Location:** `routes/loans.js`

```javascript
// Fetch loan details with staff email
const loanDetails = await db.prepare(`
  SELECT 
    l.*,
    lc.name as category_name,
    u.email,
    u.full_name
  FROM loans l
  JOIN loan_categories lc ON lc.id = l.category_id
  JOIN users u ON u.id = l.user_id
  WHERE l.id = ?
`).get(req.params.id);

// Send email notification
await sendLoanApprovalNotification(
  loanDetails.email,
  loanDetails.full_name,
  loanDetails.amount_disbursed,
  loanDetails.category_name,
  loanDetails.interest_rate,
  loanDetails.loan_term_months
);
```

### Admin Privileges Email Integration

**Location:** `routes/admin.js`

```javascript
// Send email only for staff members being granted admin privileges
if (linked_staff_id && require_password_change) {
  const baseUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
  const adminLoginUrl = `${baseUrl}/admin-login.html`;
  
  await sendAdminPrivilegesGranted(
    email,
    full_name,
    username,
    password, // Plain text password (Admin@2026)
    adminLoginUrl
  );
}
```

### Error Handling

Both notification integrations include error handling:

```javascript
try {
  await sendEmailNotification(...);
  console.log('✅ Email sent successfully');
} catch (emailError) {
  console.error('❌ Failed to send email:', emailError);
  // Don't fail the operation if email fails
}
```

**Philosophy:** Email failures are logged but don't break the approval/creation process. The primary operation (loan approval or admin creation) succeeds even if the email fails.

---

## 📧 Email Templates

### Template Structure

Each notification includes:
1. **HTML Template** - Fully styled, responsive email with:
   - Gradient headers with emoji icons
   - Professional typography and spacing
   - Color-coded information boxes
   - Responsive tables for details
   - Call-to-action buttons
   - Branded footer

2. **Plain Text Template** - Fallback for email clients that don't support HTML

### Color Schemes

- **Loan Approval:** Green gradient (#15803d → #16a34a) - success theme
- **Admin Privileges:** Purple gradient (#6366f1 → #8b5cf6) - admin theme
- **Important Notices:** Yellow/amber (#fef3c7 background, #92400e text)
- **Info Boxes:** Blue (#dbeafe background, #1e40af text)

---

## 🧪 Testing Email Notifications

### Local Testing

1. Set up Resend API key in `.env`
2. Use Resend's test domain (emails sent from `onboarding@resend.dev`)
3. Test loan approval:
   ```bash
   # Create a test loan application as a staff member
   # Then approve it as an admin
   PUT /api/loans/:id/approve
   ```
4. Test admin privileges:
   ```bash
   # Select a staff member and assign admin privileges
   POST /api/admin/admins
   ```

### Production Testing

1. Verify your custom domain in Resend dashboard
2. Update sender emails in `services/emailService.js`
3. Set `BASE_URL` to your production URL
4. Test with real staff email addresses
5. Check email delivery in Resend dashboard logs

---

## 🚨 Troubleshooting

### Emails Not Sending

**Check 1:** Verify `RESEND_API_KEY` is set correctly
```javascript
console.log('RESEND_API_KEY set:', !!process.env.RESEND_API_KEY);
```

**Check 2:** Look for error logs in console
```
❌ Failed to send loan approval email: [error message]
```

**Check 3:** Verify recipient email addresses are valid
- Check staff email in database
- Ensure no typos in email addresses

**Check 4:** Check Resend dashboard for delivery status
- Go to [Resend Logs](https://resend.com/logs)
- View delivery status, bounces, and errors

### Email Service Not Initialized

If you see:
```
⚠️  RESEND_API_KEY not set. Email functionality will be disabled.
```

Add your API key to `.env` and restart the server.

### Custom Domain Issues

If emails fail with domain verification errors:
1. Verify your domain in Resend dashboard
2. Add required DNS records (SPF, DKIM)
3. Wait for DNS propagation (up to 48 hours)
4. Test with Resend's verification tool

---

## 🔐 Security Considerations

### Password Transmission

⚠️ **Important:** The admin privileges email sends the temporary password (`Admin@2026`) in plain text via email. This is acceptable because:

1. It's a **temporary password** that must be changed on first login
2. The `must_change_password` flag forces password change
3. All admin accounts are flagged with `must_change_password: 1`
4. The email clearly states password change is required

**Best Practice:** Consider implementing a password reset link instead of sending the password directly in future versions.

### Email Content

- Loan approval emails contain financial information (amounts, terms)
- Admin emails contain login credentials
- All emails use secure HTTPS links for production
- No sensitive personal data beyond what's necessary

---

## 📚 Related Files

- `services/emailService.js` - Email service implementation and templates
- `routes/loans.js` - Loan approval endpoint with email integration
- `routes/admin.js` - Admin creation endpoint with email integration
- `database/schema.js` - Database schema with `admins` table
- `.env.example` - Environment configuration template

---

## 🎯 Future Enhancements

Potential additions to the email notification system:

1. **Application Status Updates**
   - Notify applicants when application is reviewed
   - Send rejection emails with reasons

2. **Loan Reminders**
   - Monthly repayment reminders
   - Overdue payment notifications

3. **Contribution Confirmations**
   - Monthly contribution receipts
   - Annual contribution summaries

4. **System Alerts**
   - Low account balance warnings
   - Benefit accrual notifications

5. **Admin Notifications**
   - New loan applications pending review
   - Daily/weekly activity summaries

---

## 📞 Support

For issues with email delivery or configuration:
1. Check the troubleshooting section above
2. Review Resend dashboard logs
3. Contact Resend support for API issues
4. Review application logs for detailed error messages

---

**Last Updated:** 2026-09-01  
**Version:** 1.0.0
