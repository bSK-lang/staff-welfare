const { Resend } = require('resend');

// Initialize Resend client
let resend = null;

if (process.env.RESEND_API_KEY) {
  resend = new Resend(process.env.RESEND_API_KEY);
  console.log('✅ Email service initialized with Resend');
} else {
  console.warn('⚠️  RESEND_API_KEY not set. Email functionality will be disabled.');
}

// Sender email configuration
const SENDER_EMAILS = {
  noreply: 'noreply@rmustaffwelfarefund.com',
  support: 'gabriel.akakpo@rmu.edu.gh',
  security: 'security@rmustaffwelfarefund.com'
};

// For testing with Resend's test domain (before custom domain verification)
const TEST_SENDER = 'onboarding@resend.dev';

// Use test sender if custom domain not verified, otherwise use configured senders
const FROM_NOREPLY = process.env.NODE_ENV === 'production' ? SENDER_EMAILS.noreply : TEST_SENDER;
const FROM_SUPPORT = process.env.NODE_ENV === 'production' ? SENDER_EMAILS.support : TEST_SENDER;
const FROM_SECURITY = process.env.NODE_ENV === 'production' ? SENDER_EMAILS.security : TEST_SENDER;

/**
 * Send application confirmation email
 */
async function sendApplicationConfirmation(recipientEmail, fullName, referenceNumber) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping application confirmation email.');
    return { success: false, message: 'Email service not configured' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_NOREPLY,
      to: recipientEmail,
      subject: 'Application Received - RMU Staff Welfare Fund',
      html: generateApplicationConfirmationHTML(fullName, referenceNumber),
      text: generateApplicationConfirmationText(fullName, referenceNumber)
    });

    if (error) {
      console.error('❌ Error sending application confirmation:', error);
      return { success: false, error };
    }

    console.log('✅ Application confirmation email sent:', data);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send application confirmation email:', error);
    throw error;
  }
}

/**
 * Send application approval email with login credentials
 */
async function sendApplicationApproval(recipientEmail, fullName, tempPassword, loginUrl) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping approval email.');
    return { success: false, message: 'Email service not configured' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_SECURITY,
      to: recipientEmail,
      subject: 'Application Approved - RMU Staff Welfare Fund',
      html: generateApprovalEmailHTML(fullName, recipientEmail, tempPassword, loginUrl),
      text: generateApprovalEmailText(fullName, recipientEmail, tempPassword, loginUrl)
    });

    if (error) {
      console.error('❌ Error sending approval email:', error);
      return { success: false, error };
    }

    console.log('✅ Approval email sent:', data);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send approval email:', error);
    throw error;
  }
}

/**
 * Send password reset OTP email
 */
async function sendPasswordResetOTP(recipientEmail, fullName, otpCode) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping OTP email.');
    return { success: false, message: 'Email service not configured' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_SECURITY,
      to: recipientEmail,
      subject: 'Password Reset Code - RMU Staff Welfare Fund',
      html: generatePasswordResetOTPHTML(fullName, otpCode),
      text: generatePasswordResetOTPText(fullName, otpCode)
    });

    if (error) {
      console.error('❌ Error sending OTP email:', error);
      return { success: false, error };
    }

    console.log('✅ OTP email sent:', data);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send OTP email:', error);
    throw error;
  }
}

/**
 * Generate HTML for application confirmation email
 */
function generateApplicationConfirmationHTML(fullName, referenceNumber) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Application Received</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;max-width:600px;">
          
          <tr>
            <td style="background-color:#1E3A8A;padding:40px 32px;border-bottom:1px solid #1E40AF;">
              <h1 style="margin:0;color:#FFFFFF;font-size:24px;font-weight:600;letter-spacing:-0.3px;">Application Received</h1>
              <p style="margin:8px 0 0 0;color:#DBEAFE;font-size:13px;font-weight:400;letter-spacing:0.2px;">RMU STAFF WELFARE FUND</p>
            </td>
          </tr>

          <tr>
            <td style="padding:48px 32px;">
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#1A1A1A;">Dear ${fullName},</p>
              
              <p style="margin:0 0 32px 0;font-size:15px;line-height:1.7;color:#2D3748;">Thank you for submitting your membership application to the RMU Staff Welfare Fund. Your application has been received and is currently under review.</p>

              <div style="background-color:#F7FAFC;border:1px solid #E2E8F0;padding:20px;margin:0 0 32px 0;">
                <p style="margin:0 0 8px 0;color:#4A5568;font-size:13px;font-weight:500;">Reference Number</p>
                <p style="margin:0;color:#1A1A1A;font-size:18px;font-weight:700;letter-spacing:0.5px;">${referenceNumber}</p>
              </div>

              <div style="margin:0 0 32px 0;">
                <h3 style="margin:0 0 16px 0;color:#1A1A1A;font-size:15px;font-weight:600;">Next Steps</h3>
                <p style="margin:0 0 12px 0;color:#2D3748;font-size:14px;line-height:1.7;">Our administrative team will review your application within 3-5 business days.</p>
                <p style="margin:0;color:#2D3748;font-size:14px;line-height:1.7;">You will receive an email notification once your application has been processed.</p>
              </div>

              <div style="background-color:#F7FAFC;border-left:3px solid #4A5568;padding:16px 20px;margin:0 0 32px 0;">
                <p style="margin:0;font-size:13px;line-height:1.6;color:#2D3748;">Please retain your reference number for future correspondence.</p>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#718096;">For inquiries, contact us at <a href="mailto:gabriel.akakpo@rmu.edu.gh" style="color:#1E3A8A;text-decoration:none;">gabriel.akakpo@rmu.edu.gh</a></p>
            </td>
          </tr>

          <tr>
            <td style="background-color:#F7FAFC;padding:24px 32px;text-align:center;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#718096;letter-spacing:0.3px;">RMU STAFF WELFARE FUND</p>
              <p style="margin:0;font-size:11px;color:#A0AEC0;">This is an automated notification. Please do not reply to this email.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Generate plain text for application confirmation email
 */
function generateApplicationConfirmationText(fullName, referenceNumber) {
  return `
RMU Staff Welfare Fund - Application Received

Dear ${fullName},

Thank you for submitting your membership application to the RMU Staff Welfare Fund. Your application has been received and is currently under review.

REFERENCE NUMBER: ${referenceNumber}

NEXT STEPS:
Our administrative team will review your application within 3-5 business days. You will receive an email notification once your application has been processed.

Please retain your reference number for future correspondence.

For inquiries, contact us at gabriel.akakpo@rmu.edu.gh

---
RMU STAFF WELFARE FUND
This is an automated notification. Please do not reply to this email.
  `;
}

/**
 * Generate HTML for approval email
 */
function generateApprovalEmailHTML(fullName, userEmail, tempPassword, loginUrl) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Application Approved</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;max-width:600px;">
          
          <tr>
            <td style="background-color:#1E3A8A;padding:40px 32px;border-bottom:1px solid #1E40AF;">
              <h1 style="margin:0;color:#FFFFFF;font-size:24px;font-weight:600;letter-spacing:-0.3px;">Application Approved</h1>
              <p style="margin:8px 0 0 0;color:#DBEAFE;font-size:13px;font-weight:400;letter-spacing:0.2px;">RMU STAFF WELFARE FUND</p>
            </td>
          </tr>

          <tr>
            <td style="padding:48px 32px;">
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#1A1A1A;">Dear ${fullName},</p>
              
              <p style="margin:0 0 32px 0;font-size:15px;line-height:1.7;color:#2D3748;">Your membership application has been approved. You now have access to the Member Portal.</p>

              <div style="background-color:#F7FAFC;border:1px solid #E2E8F0;padding:24px;margin:0 0 32px 0;">
                <h2 style="margin:0 0 20px 0;color:#1A1A1A;font-size:16px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">Login Credentials</h2>
                
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="padding:10px 0;color:#4A5568;font-size:14px;font-weight:400;">Email</td>
                    <td style="padding:10px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:600;">${userEmail}</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 0;color:#4A5568;font-size:14px;font-weight:400;">Temporary Password</td>
                    <td style="padding:10px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:700;letter-spacing:1px;">${tempPassword}</td>
                  </tr>
                </table>
              </div>

              <div style="background-color:#F7FAFC;border-left:3px solid #4A5568;padding:16px 20px;margin:0 0 32px 0;">
                <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#2D3748;font-weight:600;">Security Notice</p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#2D3748;">You will be required to change your password upon first login. Do not share your credentials with anyone.</p>
              </div>

              <div style="text-align:center;margin-bottom:32px;">
                <a href="${loginUrl}" style="display:inline-block;background-color:#1E3A8A;color:#FFFFFF;text-decoration:none;padding:14px 40px;border-radius:2px;font-weight:500;font-size:14px;letter-spacing:0.3px;">
                  Access Member Portal
                </a>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#718096;">For support, contact us at <a href="mailto:gabriel.akakpo@rmu.edu.gh" style="color:#1E3A8A;text-decoration:none;">gabriel.akakpo@rmu.edu.gh</a></p>
            </td>
          </tr>

          <tr>
            <td style="background-color:#F7FAFC;padding:24px 32px;text-align:center;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#718096;letter-spacing:0.3px;">RMU STAFF WELFARE FUND</p>
              <p style="margin:0;font-size:11px;color:#A0AEC0;">This is an automated notification. Please do not reply to this email.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Generate plain text for approval email
 */
function generateApprovalEmailText(fullName, userEmail, tempPassword, loginUrl) {
  return `
RMU Staff Welfare Fund - Application Approved

Dear ${fullName},

Your membership application has been approved. You now have access to the Member Portal.

LOGIN CREDENTIALS:
Email: ${userEmail}
Temporary Password: ${tempPassword}

LOGIN URL:
${loginUrl}

SECURITY NOTICE:
You will be required to change your password upon first login. Do not share your credentials with anyone.

For support, contact us at gabriel.akakpo@rmu.edu.gh

---
RMU STAFF WELFARE FUND
This is an automated notification. Please do not reply to this email.
  `;
}

/**
 * Generate HTML for password reset OTP email
 */
function generatePasswordResetOTPHTML(fullName, otpCode) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Reset Code</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;max-width:600px;">
          
          <tr>
            <td style="background-color:#1E3A8A;padding:40px 32px;border-bottom:1px solid #1E40AF;">
              <h1 style="margin:0;color:#FFFFFF;font-size:24px;font-weight:600;letter-spacing:-0.3px;">Password Reset Code</h1>
              <p style="margin:8px 0 0 0;color:#DBEAFE;font-size:13px;font-weight:400;letter-spacing:0.2px;">RMU STAFF WELFARE FUND</p>
            </td>
          </tr>

          <tr>
            <td style="padding:48px 32px;">
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#1A1A1A;">Dear ${fullName},</p>
              
              <p style="margin:0 0 32px 0;font-size:15px;line-height:1.7;color:#2D3748;">You have requested to reset your password. Use the verification code below to proceed.</p>

              <div style="background-color:#F7FAFC;border:1px solid #E2E8F0;padding:32px;margin:0 0 32px 0;text-align:center;">
                <p style="margin:0 0 12px 0;color:#4A5568;font-size:13px;font-weight:500;text-transform:uppercase;letter-spacing:0.5px;">Verification Code</p>
                <p style="margin:0;color:#1A1A1A;font-size:36px;font-weight:700;letter-spacing:4px;">${otpCode}</p>
                <p style="margin:12px 0 0 0;color:#718096;font-size:12px;">Valid for 10 minutes</p>
              </div>

              <div style="background-color:#F7FAFC;border-left:3px solid #4A5568;padding:16px 20px;margin:0 0 32px 0;">
                <p style="margin:0;font-size:13px;line-height:1.6;color:#2D3748;">If you did not request this code, please ignore this email. Your password will remain unchanged.</p>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#718096;">For security assistance, contact us at <a href="mailto:security@rmustaffwelfarefund.com" style="color:#1E3A8A;text-decoration:none;">security@rmustaffwelfarefund.com</a></p>
            </td>
          </tr>

          <tr>
            <td style="background-color:#F7FAFC;padding:24px 32px;text-align:center;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#718096;letter-spacing:0.3px;">RMU STAFF WELFARE FUND</p>
              <p style="margin:0;font-size:11px;color:#A0AEC0;">This is an automated notification. Please do not reply to this email.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Generate plain text for password reset OTP email
 */
function generatePasswordResetOTPText(fullName, otpCode) {
  return `
RMU Staff Welfare Fund - Password Reset Code

Dear ${fullName},

You have requested to reset your password. Use the verification code below to proceed.

VERIFICATION CODE: ${otpCode}

This code is valid for 10 minutes.

If you did not request this code, please ignore this email. Your password will remain unchanged.

For security assistance, contact us at security@rmustaffwelfarefund.com

---
RMU STAFF WELFARE FUND
This is an automated notification. Please do not reply to this email.
  `;
}

/**
 * Generate OTP email HTML (simplified version for compatibility)
 */
function generateOTPEmailHTML(name, otpCode) {
  return generatePasswordResetOTPHTML(name, otpCode);
}

/**
 * Generate OTP email text (simplified version for compatibility)
 */
function generateOTPEmailText(name, otpCode) {
  return generatePasswordResetOTPText(name, otpCode);
}

/**
 * Send password reset confirmation email
 */
async function sendPasswordResetConfirmation(recipientEmail, recipientName) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping reset confirmation email.');
    return { success: false, message: 'Email service not configured' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_SECURITY,
      to: recipientEmail,
      subject: 'Password Changed - RMU Staff Welfare Fund',
      html: generateResetConfirmationHTML(recipientName),
      text: generateResetConfirmationText(recipientName)
    });

    if (error) {
      console.error('❌ Error sending reset confirmation:', error);
      return { success: false, error };
    }

    console.log('✅ Reset confirmation email sent:', data);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send reset confirmation email:', error);
    throw error;
  }
}

/**
 * Generate HTML for password reset confirmation email
 */
function generateResetConfirmationHTML(name) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Changed</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;max-width:600px;">
          
          <tr>
            <td style="background-color:#1E3A8A;padding:40px 32px;border-bottom:1px solid #1E40AF;">
              <h1 style="margin:0;color:#FFFFFF;font-size:24px;font-weight:600;letter-spacing:-0.3px;">Password Changed</h1>
              <p style="margin:8px 0 0 0;color:#DBEAFE;font-size:13px;font-weight:400;letter-spacing:0.2px;">RMU STAFF WELFARE FUND</p>
            </td>
          </tr>

          <tr>
            <td style="padding:48px 32px;">
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#1A1A1A;">Dear ${name},</p>
              
              <p style="margin:0 0 32px 0;font-size:15px;line-height:1.7;color:#2D3748;">Your password has been successfully changed. You can now log in using your new credentials.</p>

              <div style="background-color:#F7FAFC;border-left:3px solid #4A5568;padding:16px 20px;margin:0 0 32px 0;">
                <p style="margin:0;font-size:13px;line-height:1.6;color:#2D3748;">If you did not make this change, please contact our security team immediately at <a href="mailto:security@rmustaffwelfarefund.com" style="color:#1E3A8A;text-decoration:none;">security@rmustaffwelfarefund.com</a></p>
              </div>

              <div style="text-align:center;margin-bottom:32px;">
                <a href="${process.env.BASE_URL || 'https://rmustaffwelfarefund.com'}/staff-login.html" style="display:inline-block;background-color:#1E3A8A;color:#FFFFFF;text-decoration:none;padding:14px 40px;border-radius:2px;font-weight:500;font-size:14px;letter-spacing:0.3px;">
                  Login to Portal
                </a>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#718096;">For support, contact us at <a href="mailto:gabriel.akakpo@rmu.edu.gh" style="color:#1E3A8A;text-decoration:none;">gabriel.akakpo@rmu.edu.gh</a></p>
            </td>
          </tr>

          <tr>
            <td style="background-color:#F7FAFC;padding:24px 32px;text-align:center;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#718096;letter-spacing:0.3px;">RMU STAFF WELFARE FUND</p>
              <p style="margin:0;font-size:11px;color:#A0AEC0;">This is an automated notification. Please do not reply to this email.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Generate plain text for password reset confirmation email
 */
function generateResetConfirmationText(name) {
  return `
RMU Staff Welfare Fund - Password Changed

Dear ${name},

Your password has been successfully changed. You can now log in using your new credentials.

If you did not make this change, please contact our security team immediately at security@rmustaffwelfarefund.com

LOGIN URL:
${process.env.BASE_URL || 'https://rmustaffwelfarefund.com'}/staff-login.html

For support, contact us at gabriel.akakpo@rmu.edu.gh

---
RMU STAFF WELFARE FUND
This is an automated notification. Please do not reply to this email.
  `;
}

/**
 * Send loan approval notification
 * @param {string} recipientEmail - Staff member's email
 * @param {string} fullName - Staff member's full name
 * @param {number} approvedAmount - Loan amount approved
 * @param {string} categoryName - Loan category name
 * @param {number} interestRate - Interest rate percentage
 * @param {number} loanTermMonths - Loan term in months
 * @returns {Promise<Object>} Resend API response
 */
async function sendLoanApprovalNotification(recipientEmail, fullName, approvedAmount, categoryName, interestRate, loanTermMonths, interestCharges, monthlyPayment) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping loan approval email.');
    return { success: false, message: 'Email service not configured' };
  }

  // Values are pre-computed and verified by the caller (routes/loans.js)
  // interestCharges = approvedAmount × (interestRate / 100)
  // monthlyPayment  = Math.ceil((approvedAmount + interestCharges) / loanTermMonths)
  console.log(`[EMAIL SVC] approvedAmount=${approvedAmount} interestRate=${interestRate} interestCharges=${interestCharges} monthlyPayment=${monthlyPayment} months=${loanTermMonths}`);

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_NOREPLY,
      to: recipientEmail,
      subject: 'Loan Application Approved - RMU Staff Welfare Fund',
      html: generateLoanApprovalHTML(fullName, approvedAmount, categoryName, interestRate, loanTermMonths, interestCharges, monthlyPayment),
      text: generateLoanApprovalText(fullName, approvedAmount, categoryName, interestRate, loanTermMonths, interestCharges, monthlyPayment)
    });

    if (error) {
      console.error('❌ Error sending loan approval email:', error);
      return { success: false, error };
    }

    console.log('✅ Loan approval email sent:', data);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send loan approval email:', error);
    throw error;
  }
}

/**
 * Send admin privileges granted notification
 * @param {string} recipientEmail - Staff member's email
 * @param {string} fullName - Staff member's full name
 * @param {string} adminUsername - Admin username
 * @param {string} tempPassword - Temporary admin password
 * @param {string} adminLoginUrl - Admin login page URL
 * @returns {Promise<Object>} Resend API response
 */
async function sendAdminPrivilegesGranted(recipientEmail, fullName, adminUsername, tempPassword, adminLoginUrl) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping admin privileges email.');
    return { success: false, message: 'Email service not configured' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_SECURITY,
      to: recipientEmail,
      subject: 'Admin Privileges Granted - RMU Staff Welfare Fund',
      html: generateAdminPrivilegesHTML(fullName, adminUsername, tempPassword, adminLoginUrl),
      text: generateAdminPrivilegesText(fullName, adminUsername, tempPassword, adminLoginUrl)
    });

    if (error) {
      console.error('❌ Error sending admin privileges email:', error);
      return { success: false, error };
    }

    console.log('✅ Admin privileges email sent:', data);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send admin privileges email:', error);
    throw error;
  }
}

/**
 * Calculate monthly payment for a loan
 */
function calculateMonthlyPayment(principal, annualRate, months) {
  // Flat interest: interest = principal × rate%
  // Normalise: handle both whole number (10) and decimal (0.10) formats
  const ratePercent = annualRate < 1 ? annualRate * 100 : annualRate;
  const interestCharges = principal * (ratePercent / 100);
  return Math.ceil((principal + interestCharges) / months);
}

/**
 * Generate HTML for loan approval email
 */
function generateLoanApprovalHTML(fullName, approvedAmount, categoryName, interestRate, loanTermMonths, interestCharges, monthlyPayment) {

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Loan Application Approved</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;max-width:600px;">
          
          <tr>
            <td style="background-color:#1E3A8A;padding:40px 32px;border-bottom:1px solid #1E40AF;">
              <h1 style="margin:0;color:#FFFFFF;font-size:24px;font-weight:600;letter-spacing:-0.3px;">Loan Application Approved</h1>
              <p style="margin:8px 0 0 0;color:#DBEAFE;font-size:13px;font-weight:400;letter-spacing:0.2px;">RMU STAFF WELFARE FUND</p>
            </td>
          </tr>

          <tr>
            <td style="padding:48px 32px;">
              
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#1A1A1A;">Dear ${fullName},</p>
              
              <p style="margin:0 0 32px 0;font-size:15px;line-height:1.7;color:#2D3748;">We are pleased to inform you that your loan application has been approved and is being processed for disbursement.</p>

              <div style="background-color:#F7FAFC;border:1px solid #E2E8F0;padding:24px;margin:0 0 32px 0;">
                <h2 style="margin:0 0 20px 0;color:#1A1A1A;font-size:16px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">Loan Summary</h2>
                
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="padding:10px 0;color:#4A5568;font-size:14px;font-weight:400;">Loan Category</td>
                    <td style="padding:10px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:500;">${categoryName}</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 0;color:#4A5568;font-size:14px;font-weight:400;">Approved Amount</td>
                    <td style="padding:10px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:600;">GHC ${approvedAmount.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 0;color:#4A5568;font-size:14px;font-weight:400;">Interest Rate</td>
                    <td style="padding:10px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:500;">${interestRate.toFixed(1)}%</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 0;color:#4A5568;font-size:14px;font-weight:400;">Repayment Period</td>
                    <td style="padding:10px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:500;">${loanTermMonths} months</td>
                  </tr>
                  <tr style="border-top:2px solid #1E3A8A;">
                    <td style="padding:16px 0 10px 0;color:#1E3A8A;font-size:15px;font-weight:600;">Monthly Deduction</td>
                    <td style="padding:16px 0 10px 0;color:#1E3A8A;font-size:18px;text-align:right;font-weight:700;">GHC ${monthlyPayment.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                  </tr>
                </table>
              </div>

              <div style="margin:0 0 32px 0;">
                <h3 style="margin:0 0 16px 0;color:#1A1A1A;font-size:15px;font-weight:600;">Disbursement and Repayment</h3>
                <p style="margin:0 0 12px 0;color:#2D3748;font-size:14px;line-height:1.7;">Pick up your cheque from the welfare office on Wednesday or Friday.</p>
                <p style="margin:0;color:#2D3748;font-size:14px;line-height:1.7;">Monthly deductions of GHC ${monthlyPayment.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} will commence from your salary beginning next payment cycle.</p>
              </div>

              <div style="background-color:#F7FAFC;border-left:3px solid #4A5568;padding:16px 20px;margin:0 0 32px 0;">
                <p style="margin:0;font-size:13px;line-height:1.6;color:#2D3748;"><strong>Important:</strong> Ensure continuous salary payments to maintain your repayment schedule and avoid penalties.</p>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#718096;">For inquiries, contact us at <a href="mailto:gabriel.akakpo@rmu.edu.gh" style="color:#1E3A8A;text-decoration:none;">gabriel.akakpo@rmu.edu.gh</a></p>
            </td>
          </tr>

          <tr>
            <td style="background-color:#F7FAFC;padding:24px 32px;text-align:center;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#718096;letter-spacing:0.3px;">RMU STAFF WELFARE FUND</p>
              <p style="margin:0;font-size:11px;color:#A0AEC0;">This is an automated notification. Please do not reply to this email.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Generate plain text for loan approval email
 */
function generateLoanApprovalText(fullName, approvedAmount, categoryName, interestRate, loanTermMonths, interestCharges, monthlyPayment) {
  return `
RMU Staff Welfare Fund - Loan Application Approved

Dear ${fullName},

We are pleased to inform you that your loan application has been approved.

LOAN SUMMARY:
Loan Category: ${categoryName}
Approved Amount: GHC ${approvedAmount.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
Interest Rate: ${interestRate.toFixed(1)}%
Repayment Period: ${loanTermMonths} months

Monthly Deduction: GHC ${monthlyPayment.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}

DISBURSEMENT AND REPAYMENT:
Pick up your cheque from the welfare office on Wednesday or Friday.

Monthly deductions of GHC ${monthlyPayment.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} will commence from your salary beginning next payment cycle.

IMPORTANT:
Ensure continuous salary payments to maintain your repayment schedule and avoid penalties.

VIEW LOAN DETAILS:
${process.env.BASE_URL || 'https://rmustaffwelfarefund.com'}/staff-login.html

For inquiries, contact us at gabriel.akakpo@rmu.edu.gh

---
RMU STAFF WELFARE FUND
This is an automated notification. Please do not reply to this email.
  `;
}

/**
 * Generate HTML for admin privileges granted email
 */
function generateAdminPrivilegesHTML(fullName, adminUsername, tempPassword, adminLoginUrl) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Privileges Granted</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;max-width:600px;">
          
          <tr>
            <td style="background-color:#2D3748;padding:40px 32px;border-bottom:1px solid#4A5568;">
              <h1 style="margin:0;color:#FFFFFF;font-size:24px;font-weight:600;letter-spacing:-0.3px;">Admin Privileges Granted</h1>
              <p style="margin:8px 0 0 0;color:#CBD5E0;font-size:13px;font-weight:400;letter-spacing:0.2px;">RMU STAFF WELFARE FUND</p>
            </td>
          </tr>

          <tr>
            <td style="padding:48px 32px;">
              
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#1A1A1A;">Dear ${fullName},</p>
              
              <p style="margin:0 0 32px 0;font-size:15px;line-height:1.7;color:#2D3748;">You have been granted administrative access to the RMU Staff Welfare Fund management system. You now have the ability to manage member accounts, process applications, and oversee fund operations.</p>

              <div style="background-color:#F7FAFC;border:1px solid #E2E8F0;padding:24px;margin:0 0 24px 0;">
                <h2 style="margin:0 0 20px 0;color:#1A1A1A;font-size:16px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">Admin Credentials</h2>
                
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="padding:10px 0;color:#4A5568;font-size:14px;font-weight:400;">Admin Username</td>
                    <td style="padding:10px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:700;letter-spacing:0.5px;">${adminUsername}</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 0;color:#4A5568;font-size:14px;font-weight:400;">Temporary Password</td>
                    <td style="padding:10px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:700;letter-spacing:1px;">${tempPassword}</td>
                  </tr>
                  <tr>
                    <td colspan="2" style="padding:16px 0 0 0;">
                      <p style="margin:0;color:#4A5568;font-size:12px;font-weight:400;">Admin Login URL</p>
                      <p style="margin:4px 0 0 0;"><a href="${adminLoginUrl}" style="color:#2D3748;font-size:13px;text-decoration:none;word-break:break-all;">${adminLoginUrl}</a></p>
                    </td>
                  </tr>
                </table>
              </div>

              <div style="background-color:#F7FAFC;border-left:3px solid #4A5568;padding:16px 20px;margin:0 0 24px 0;">
                <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#2D3748;font-weight:600;">Password Change Required</p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#2D3748;">You will be prompted to change your password upon your first login. Your staff member account and credentials remain unchanged.</p>
              </div>

              <div style="margin:0 0 32px 0;">
                <h3 style="margin:0 0 16px 0;color:#1A1A1A;font-size:15px;font-weight:600;">Administrative Responsibilities</h3>
                <ul style="margin:0;padding:0 0 0 20px;color:#2D3748;font-size:14px;line-height:1.8;">
                  <li style="margin:0 0 8px 0;">Review and process membership applications</li>
                  <li style="margin:0 0 8px 0;">Manage staff accounts and profiles</li>
                  <li style="margin:0 0 8px 0;">Process and approve loan requests</li>
                  <li style="margin:0 0 8px 0;">Record financial transactions and contributions</li>
                  <li style="margin:0 0 8px 0;">Generate reports and analytics</li>
                  <li style="margin:0 0 8px 0;">Maintain data security and confidentiality</li>
                </ul>
              </div>

              <div style="text-align:center;margin-bottom:32px;">
                <a href="${adminLoginUrl}" style="display:inline-block;background-color:#2D3748;color:#FFFFFF;text-decoration:none;padding:14px 40px;border-radius:2px;font-weight:500;font-size:14px;letter-spacing:0.3px;">
                  Access Admin Dashboard
                </a>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#718096;">For support, contact us at <a href="mailto:gabriel.akakpo@rmu.edu.gh" style="color:#2D3748;text-decoration:none;">gabriel.akakpo@rmu.edu.gh</a></p>
            </td>
          </tr>

          <tr>
            <td style="background-color:#F7FAFC;padding:24px 32px;text-align:center;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#718096;letter-spacing:0.3px;">RMU STAFF WELFARE FUND</p>
              <p style="margin:0;font-size:11px;color:#A0AEC0;">This is an automated notification. Please do not reply to this email.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Generate plain text for admin privileges granted email
 */
function generateAdminPrivilegesText(fullName, adminUsername, tempPassword, adminLoginUrl) {
  return `
RMU Staff Welfare Fund - Admin Privileges Granted

Dear ${fullName},

You have been granted administrative access to the RMU Staff Welfare Fund management system. You now have the ability to manage member accounts, process applications, and oversee fund operations.

ADMIN CREDENTIALS:
Admin Username: ${adminUsername}
Temporary Password: ${tempPassword}
Admin Login URL: ${adminLoginUrl}

PASSWORD CHANGE REQUIRED:
You will be prompted to change your password upon your first login. Your staff member account and credentials remain unchanged.

ADMINISTRATIVE RESPONSIBILITIES:
- Review and process membership applications
- Manage staff accounts and profiles
- Process and approve loan requests
- Record financial transactions and contributions
- Generate reports and analytics
- Maintain data security and confidentiality

ACCESS ADMIN DASHBOARD:
${adminLoginUrl}

For support, contact us at gabriel.akakpo@rmu.edu.gh

---
RMU STAFF WELFARE FUND
This is an automated notification. Please do not reply to this email.
  `;
}

// Admin email for benefit request notifications
const ADMIN_EMAIL = 'gabriel.akakpo@rmu.edu.gh';

/**
 * Notify admin that a staff member has submitted a benefit withdrawal request
 */
async function sendBenefitRequestNotification(staffFullName, staffNumber, amount, reason) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping benefit request notification.');
    return { success: false, message: 'Email service not configured' };
  }

  const fmtAmount = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_NOREPLY,
      to: ADMIN_EMAIL,
      subject: `Benefit Withdrawal Request - ${staffFullName} (${staffNumber})`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Benefit Withdrawal Request</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;max-width:600px;">
          <tr>
            <td style="background-color:#1E3A8A;padding:32px;border-bottom:1px solid #1E40AF;">
              <h1 style="margin:0;color:#FFFFFF;font-size:22px;font-weight:600;">Benefit Withdrawal Request</h1>
              <p style="margin:8px 0 0 0;color:#DBEAFE;font-size:13px;">RMU STAFF WELFARE FUND — Admin Notification</p>
            </td>
          </tr>
          <tr>
            <td style="padding:40px 32px;">
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#1A1A1A;">A staff member has submitted a benefit withdrawal request and is awaiting your review.</p>

              <div style="background-color:#F7FAFC;border:1px solid #E2E8F0;padding:24px;margin:0 0 28px 0;">
                <h2 style="margin:0 0 16px 0;color:#1A1A1A;font-size:15px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">Request Details</h2>
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="padding:8px 0;color:#4A5568;font-size:14px;">Staff Name</td>
                    <td style="padding:8px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:600;">${staffFullName}</td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;color:#4A5568;font-size:14px;">Staff Number</td>
                    <td style="padding:8px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:500;">${staffNumber}</td>
                  </tr>
                  <tr style="border-top:2px solid #1E3A8A;">
                    <td style="padding:14px 0 8px 0;color:#1E3A8A;font-size:15px;font-weight:600;">Amount Requested</td>
                    <td style="padding:14px 0 8px 0;color:#1E3A8A;font-size:18px;text-align:right;font-weight:700;">GHC ${fmtAmount}</td>
                  </tr>
                </table>
              </div>

              <div style="background-color:#F7FAFC;border-left:3px solid #4A5568;padding:16px 20px;margin:0 0 28px 0;">
                <p style="margin:0 0 6px 0;font-size:13px;color:#4A5568;font-weight:600;">Reason for Request</p>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#2D3748;">${reason}</p>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#718096;">Please log in to the admin dashboard to review and process this request.</p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F7FAFC;padding:24px 32px;text-align:center;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#718096;letter-spacing:0.3px;">RMU STAFF WELFARE FUND</p>
              <p style="margin:0;font-size:11px;color:#A0AEC0;">This is an automated notification. Please do not reply to this email.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
      text: `RMU Staff Welfare Fund - Benefit Withdrawal Request

A staff member has submitted a benefit withdrawal request awaiting your review.

REQUEST DETAILS:
Staff Name: ${staffFullName}
Staff Number: ${staffNumber}
Amount Requested: GHC ${fmtAmount}

REASON:
${reason}

Please log in to the admin dashboard to review and process this request.

---
RMU STAFF WELFARE FUND
This is an automated notification. Please do not reply to this email.`
    });

    if (error) {
      console.error('❌ Error sending benefit request notification:', error);
      return { success: false, error };
    }

    console.log('✅ Benefit request notification sent to admin:', data);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send benefit request notification:', error);
    throw error;
  }
}

/**
 * Notify staff member of the admin's decision on their benefit withdrawal request
 */
async function sendBenefitDecisionNotification(recipientEmail, fullName, action, amount, adminNotes) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping benefit decision email.');
    return { success: false, message: 'Email service not configured' };
  }

  const approved = action === 'approve';
  const fmtAmount = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const statusLabel = approved ? 'Approved' : 'Rejected';
  const headerColor = approved ? '#15803D' : '#B91C1C';
  const subjectLine = approved
    ? `Benefit Withdrawal Request Approved - GHC ${fmtAmount}`
    : `Benefit Withdrawal Request Not Approved`;

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_NOREPLY,
      to: recipientEmail,
      subject: `${subjectLine} - RMU Staff Welfare Fund`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Benefit Request ${statusLabel}</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;max-width:600px;">
          <tr>
            <td style="background-color:${headerColor};padding:32px;border-bottom:1px solid ${headerColor};">
              <h1 style="margin:0;color:#FFFFFF;font-size:22px;font-weight:600;">Benefit Request ${statusLabel}</h1>
              <p style="margin:8px 0 0 0;color:#FFFFFF;font-size:13px;opacity:0.85;">RMU STAFF WELFARE FUND</p>
            </td>
          </tr>
          <tr>
            <td style="padding:40px 32px;">
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#1A1A1A;">Dear ${fullName},</p>

              ${approved
                ? `<p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#2D3748;">Your benefit withdrawal request has been <strong style="color:#15803D;">approved</strong>. Please kindly pick up the cheque on Wednesday or Friday from the Welfare office.</p>`
                : `<p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#2D3748;">We regret to inform you that your benefit withdrawal request has <strong style="color:#B91C1C;">not been approved</strong> at this time.</p>`
              }

              <div style="background-color:#F7FAFC;border:1px solid #E2E8F0;padding:24px;margin:0 0 28px 0;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="padding:8px 0;color:#4A5568;font-size:14px;">Amount Requested</td>
                    <td style="padding:8px 0;color:#1A1A1A;font-size:14px;text-align:right;font-weight:600;">GHC ${fmtAmount}</td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;color:#4A5568;font-size:14px;">Decision</td>
                    <td style="padding:8px 0;font-size:14px;text-align:right;font-weight:700;color:${headerColor};">${statusLabel}</td>
                  </tr>
                </table>
              </div>

              ${adminNotes ? `
              <div style="background-color:#F7FAFC;border-left:3px solid #4A5568;padding:16px 20px;margin:0 0 28px 0;">
                <p style="margin:0 0 6px 0;font-size:13px;color:#4A5568;font-weight:600;">Note from Secretariat</p>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#2D3748;">${adminNotes}</p>
              </div>` : ''}

              <p style="margin:0;font-size:13px;line-height:1.6;color:#718096;">For inquiries, contact us at <a href="mailto:gabriel.akakpo@rmu.edu.gh" style="color:#1E3A8A;text-decoration:none;">gabriel.akakpo@rmu.edu.gh</a></p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F7FAFC;padding:24px 32px;text-align:center;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#718096;letter-spacing:0.3px;">RMU STAFF WELFARE FUND</p>
              <p style="margin:0;font-size:11px;color:#A0AEC0;">This is an automated notification. Please do not reply to this email.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
      text: `RMU Staff Welfare Fund - Benefit Request ${statusLabel}

Dear ${fullName},

${approved
  ? `Your benefit withdrawal request of GHC ${fmtAmount} has been APPROVED. Please kindly pick up the cheque on Wednesday or Friday from the Welfare office.`
  : `Your benefit withdrawal request of GHC ${fmtAmount} has NOT been approved at this time.`
}

DECISION: ${statusLabel}
AMOUNT: GHC ${fmtAmount}
${adminNotes ? `\nNOTE FROM SECRETARIAT:\n${adminNotes}\n` : ''}
For inquiries, contact us at gabriel.akakpo@rmu.edu.gh

---
RMU STAFF WELFARE FUND
This is an automated notification. Please do not reply to this email.`
    });

    if (error) {
      console.error('❌ Error sending benefit decision email:', error);
      return { success: false, error };
    }

    console.log('✅ Benefit decision email sent:', data);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send benefit decision email:', error);
    throw error;
  }
}

/**
 * sendInterestAllocationNotification
 * Sent to each staff member after the monthly interest distribution runs.
 *
 * @param {string} recipientEmail
 * @param {string} fullName
 * @param {string} period           YYYY-MM e.g. '2026-08'
 * @param {number} interestAmount   GHC allocated this period
 * @param {number} contributionBalance  Staff's total contribution balance
 * @param {number} dividendPerShare  The dividend per share used
 * @returns {Promise<Object>}
 */
async function sendInterestAllocationNotification(
  recipientEmail,
  fullName,
  period,
  interestAmount,
  contributionBalance,
  dividendPerShare
) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping interest allocation email.');
    return { success: false, message: 'Email service not configured' };
  }

  const portalUrl = `${process.env.BASE_URL || 'https://rmustaffwelfarefund.com'}/login`;

  // Format month for display e.g. '2026-08' → 'August 2026'
  const [y, m] = period.split('-');
  const monthName = new Date(parseInt(y), parseInt(m) - 1, 1)
    .toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const fmt = (n) =>
    `GHC ${parseFloat(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>Interest Allocated — ${monthName}</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" border="0"
             style="background:#FFFFFF;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,0.08);max-width:600px;">

        <!-- Header -->
        <tr>
          <td style="background-color:#1E3A8A;padding:40px 32px;border-bottom:1px solid #1E40AF;">
            <h1 style="margin:0;color:#FFFFFF;font-size:24px;font-weight:600;">Interest Allocated</h1>
            <p style="margin:8px 0 0 0;color:#DBEAFE;font-size:13px;">RMU STAFF WELFARE FUND — ${monthName}</p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:48px 32px;">
            <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#1A1A1A;">Dear ${fullName},</p>
            <p style="margin:0 0 32px 0;font-size:15px;line-height:1.7;color:#2D3748;">
              We are pleased to inform you that your interest allocation for
              <strong>${monthName}</strong> has been credited to your welfare account.
            </p>

            <!-- Summary box -->
            <table width="100%" cellpadding="0" cellspacing="0" border="0"
                   style="background:#F0F4FF;border-radius:8px;margin-bottom:32px;">
              <tr>
                <td style="padding:24px 28px;">
                  <table width="100%" cellpadding="0" cellspacing="8">
                    <tr>
                      <td style="font-size:13px;color:#4A5568;padding:6px 0;">Period</td>
                      <td style="font-size:13px;font-weight:600;color:#1A1A1A;text-align:right;">${monthName}</td>
                    </tr>
                    <tr>
                      <td style="font-size:13px;color:#4A5568;padding:6px 0;">Your Contribution Balance</td>
                      <td style="font-size:13px;font-weight:600;color:#1A1A1A;text-align:right;">${fmt(contributionBalance)}</td>
                    </tr>
                    <tr>
                      <td style="font-size:13px;color:#4A5568;padding:6px 0;">Dividend per Share</td>
                      <td style="font-size:13px;font-weight:600;color:#1A1A1A;text-align:right;">${parseFloat(dividendPerShare).toFixed(6)}</td>
                    </tr>
                    <tr>
                      <td colspan="2" style="border-top:1px solid #CBD5E0;padding-top:12px;"></td>
                    </tr>
                    <tr>
                      <td style="font-size:16px;font-weight:700;color:#1E3A8A;padding:4px 0;">Interest Allocated</td>
                      <td style="font-size:18px;font-weight:700;color:#15803D;text-align:right;">${fmt(interestAmount)}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <p style="margin:0 0 32px 0;font-size:14px;line-height:1.7;color:#4A5568;">
              Log in to the staff portal to view your full account statement including
              contributions, accrued benefits, and all interest allocations.
            </p>

            <div style="text-align:center;margin-bottom:32px;">
              <a href="${portalUrl}"
                 style="display:inline-block;background-color:#1E3A8A;color:#FFFFFF;text-decoration:none;
                        padding:14px 40px;border-radius:2px;font-weight:500;font-size:14px;letter-spacing:0.3px;">
                View My Account
              </a>
            </div>

            <p style="margin:0;font-size:13px;line-height:1.6;color:#718096;">
              For queries, contact us at
              <a href="mailto:gabriel.akakpo@rmu.edu.gh"
                 style="color:#1E3A8A;text-decoration:none;">gabriel.akakpo@rmu.edu.gh</a>
            </p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background-color:#F7FAFC;padding:24px 32px;text-align:center;border-top:1px solid #E2E8F0;">
            <p style="margin:0 0 4px 0;font-size:12px;color:#718096;letter-spacing:0.3px;">RMU STAFF WELFARE FUND</p>
            <p style="margin:0;font-size:11px;color:#A0AEC0;">This is an automated notification. Please do not reply to this email.</p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = `
RMU Staff Welfare Fund — Interest Allocated

Dear ${fullName},

Your interest allocation for ${monthName} has been credited to your welfare account.

Period:                   ${monthName}
Contribution Balance:     ${fmt(contributionBalance)}
Dividend per Share:       ${parseFloat(dividendPerShare).toFixed(6)}
Interest Allocated:       ${fmt(interestAmount)}

Log in to view your full account: ${portalUrl}

For queries: gabriel.akakpo@rmu.edu.gh
---
RMU STAFF WELFARE FUND — Automated notification.
  `;

  try {
    const { data, error } = await resend.emails.send({
      from:    FROM_NOREPLY,
      to:      recipientEmail,
      subject: `Interest Allocated — ${monthName} | RMU Staff Welfare Fund`,
      html,
      text,
    });

    if (error) {
      console.error('❌ Error sending interest allocation email:', error);
      return { success: false, error };
    }

    return { success: true, data };
  } catch (error) {
    console.error('❌ Failed to send interest allocation email:', error);
    throw error;
  }
}

/**
 * Send account lockout notification to staff member
 */
async function sendAccountLockoutEmail(recipientEmail, fullName, staffNumber) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping lockout email.');
    return { success: false, message: 'Email service not configured' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_SECURITY,
      to: recipientEmail,
      subject: 'Account Locked - RMU Staff Welfare Fund',
      html: generateAccountLockoutHTML(fullName, staffNumber),
      text: generateAccountLockoutText(fullName, staffNumber),
    });

    if (error) {
      console.error('❌ Error sending lockout email:', error);
      return { success: false, error };
    }

    console.log('✅ Lockout email sent to:', recipientEmail);
    return { success: true, data };
  } catch (err) {
    console.error('❌ Failed to send lockout email:', err);
    throw err;
  }
}

function generateAccountLockoutHTML(fullName, staffNumber) {
  const timestamp = new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' });
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Account Locked</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,0.08);overflow:hidden;max-width:600px;">

          <tr>
            <td style="background-color:#b91c1c;padding:40px 32px;border-bottom:1px solid #991b1b;">
              <h1 style="margin:0;color:#FFFFFF;font-size:24px;font-weight:600;letter-spacing:-0.3px;">⚠️ Account Locked</h1>
              <p style="margin:8px 0 0 0;color:#fecaca;font-size:13px;font-weight:400;letter-spacing:0.2px;">RMU STAFF WELFARE FUND — SECURITY ALERT</p>
            </td>
          </tr>

          <tr>
            <td style="padding:48px 32px;">
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#1A1A1A;">Dear ${fullName},</p>

              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#2D3748;">
                Your account (<strong>${staffNumber}</strong>) has been <strong>locked</strong> due to 10 consecutive failed login attempts.
              </p>

              <div style="background-color:#fff5f5;border:1px solid #fecaca;border-left:4px solid #b91c1c;padding:20px 24px;margin:0 0 32px 0;">
                <p style="margin:0 0 8px 0;font-size:13px;font-weight:600;color:#b91c1c;">Lock Details</p>
                <p style="margin:0 0 4px 0;font-size:13px;color:#2D3748;"><strong>Time:</strong> ${timestamp}</p>
                <p style="margin:0 0 4px 0;font-size:13px;color:#2D3748;"><strong>Welfare ID:</strong> ${staffNumber}</p>
                <p style="margin:0;font-size:13px;color:#2D3748;"><strong>Status:</strong> Locked until admin unlocks</p>
              </div>

              <div style="background-color:#F7FAFC;border-left:3px solid #4A5568;padding:16px 20px;margin:0 0 32px 0;">
                <p style="margin:0 0 8px 0;font-size:13px;font-weight:600;color:#1A1A1A;">What to do next</p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#2D3748;">
                  If this was you, please contact the Welfare Fund administrator to have your account unlocked.<br><br>
                  If you did <strong>not</strong> attempt to log in, your account credentials may be compromised. Contact the administrator immediately at
                  <a href="mailto:gabriel.akakpo@rmu.edu.gh" style="color:#1E3A8A;text-decoration:none;">gabriel.akakpo@rmu.edu.gh</a>.
                </p>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#718096;">
                For security assistance, contact us at <a href="mailto:security@rmustaffwelfarefund.com" style="color:#1E3A8A;text-decoration:none;">security@rmustaffwelfarefund.com</a>
              </p>
            </td>
          </tr>

          <tr>
            <td style="background-color:#F7FAFC;padding:24px 32px;text-align:center;border-top:1px solid #E2E8F0;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#718096;letter-spacing:0.3px;">RMU STAFF WELFARE FUND</p>
              <p style="margin:0;font-size:11px;color:#A0AEC0;">This is an automated security notification. Please do not reply to this email.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function generateAccountLockoutText(fullName, staffNumber) {
  const timestamp = new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' });
  return `
RMU Staff Welfare Fund — SECURITY ALERT: Account Locked

Dear ${fullName},

Your account (${staffNumber}) has been locked due to 10 consecutive failed login attempts.

LOCK DETAILS:
Time: ${timestamp}
Welfare ID: ${staffNumber}
Status: Locked until admin unlocks

WHAT TO DO NEXT:
If this was you, please contact the Welfare Fund administrator to have your account unlocked.

If you did NOT attempt to log in, your account credentials may be compromised.
Contact the administrator immediately at gabriel.akakpo@rmu.edu.gh

For security assistance: security@rmustaffwelfarefund.com

---
RMU STAFF WELFARE FUND
This is an automated security notification. Please do not reply to this email.
  `;
}

module.exports = {
  sendApplicationConfirmation,
  sendApplicationApproval,
  sendPasswordResetOTP,
  sendPasswordResetConfirmation,
  sendLoanApprovalNotification,
  sendAdminPrivilegesGranted,
  sendBenefitRequestNotification,
  sendBenefitDecisionNotification,
  sendInterestAllocationNotification,
  sendAccountLockoutEmail,
};
