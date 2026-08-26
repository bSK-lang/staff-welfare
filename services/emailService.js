const { Resend } = require('resend');

// Initialize Resend with API key from environment
// Validate API key exists before initializing
if (!process.env.RESEND_API_KEY) {
  console.warn('⚠️  RESEND_API_KEY not set. Email functionality will be disabled.');
}

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// Email sender addresses using custom domain
// TODO: Verify rmustaffwelfarefund.com domain in Resend dashboard first
const SENDER_EMAILS = {
  noreply: 'noreply@rmustaffwelfarefund.com',
  support: 'support@rmustaffwelfarefund.com',
  security: 'security@rmustaffwelfarefund.com'
};

const FROM_NAME = 'RMU Staff Welfare Fund';

/**
 * Send application submission confirmation email
 * @param {string} recipientEmail - Applicant's email address
 * @param {string} fullName - Applicant's full name
 * @param {string} referenceNumber - Application reference number
 * @returns {Promise<Object>} Resend API response
 */
async function sendApplicationConfirmation(recipientEmail, fullName, referenceNumber) {
  if (!resend) {
    throw new Error('Email service not configured. Please contact administrator.');
  }

  try {
    const response = await resend.emails.send({
      from: `${FROM_NAME} <${SENDER_EMAILS.noreply}>`,
      to: recipientEmail,
      subject: 'RMU Staff Welfare Fund - Application Received',
      html: generateApplicationConfirmationHTML(fullName, referenceNumber),
      text: generateApplicationConfirmationText(fullName, referenceNumber)
    });

    console.log('✅ Application confirmation email sent:', response);
    return response;
  } catch (error) {
    console.error('❌ Failed to send application confirmation:', error);
    throw new Error('Failed to send confirmation email. Please contact support.');
  }
}

/**
 * Send application approval email with temporary credentials
 * @param {string} recipientEmail - User's email address
 * @param {string} fullName - User's full name
 * @param {string} tempPassword - Temporary password
 * @param {string} loginUrl - Link to member login page
 * @returns {Promise<Object>} Resend API response
 */
async function sendApplicationApproval(recipientEmail, fullName, tempPassword, loginUrl) {
  if (!resend) {
    throw new Error('Email service not configured. Please contact administrator.');
  }

  try {
    const response = await resend.emails.send({
      from: `${FROM_NAME} <${SENDER_EMAILS.support}>`,
      to: recipientEmail,
      subject: 'Application Approved - Welcome to RMU Staff Welfare Fund',
      html: generateApprovalEmailHTML(fullName, recipientEmail, tempPassword, loginUrl),
      text: generateApprovalEmailText(fullName, recipientEmail, tempPassword, loginUrl)
    });

    console.log('✅ Application approval email sent:', response);
    return response;
  } catch (error) {
    console.error('❌ Failed to send approval email:', error);
    throw new Error('Failed to send approval email. Please contact support.');
  }
}

/**
 * Send password reset OTP email
 * @param {string} recipientEmail - User's email address
 * @param {string} fullName - User's full name
 * @param {string} otpCode - 6-digit OTP code
 * @returns {Promise<Object>} Resend API response
 */
async function sendPasswordResetOTP(recipientEmail, fullName, otpCode) {
  if (!resend) {
    throw new Error('Email service not configured. Please contact administrator.');
  }

  try {
    const response = await resend.emails.send({
      from: `${FROM_NAME} <${SENDER_EMAILS.security}>`,
      to: recipientEmail,
      subject: 'Your Password Reset Verification Code',
      html: generatePasswordResetOTPHTML(fullName, otpCode),
      text: generatePasswordResetOTPText(fullName, otpCode)
    });

    console.log('✅ Password reset OTP email sent:', response);
    return response;
  } catch (error) {
    console.error('❌ Failed to send password reset OTP:', error);
    throw new Error('Failed to send verification email. Please try again.');
  }
}

/**
 * Generate HTML email template for application confirmation
 */
function generateApplicationConfirmationHTML(fullName, referenceNumber) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Application Received</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background-color:#f8fafc;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1e3a8a 0%,#3b82f6 100%);padding:32px;text-align:center;border-radius:12px 12px 0 0;">
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;">RMU Staff Welfare Fund</h1>
              <p style="margin:8px 0 0 0;color:rgba(255,255,255,0.9);font-size:14px;">Application Confirmation</p>
            </td>
          </tr>
          
          <!-- Body -->
          <tr>
            <td style="padding:40px 32px;">
              <div style="text-align:center;margin-bottom:24px;">
                <div style="display:inline-block;background:#dcfce7;width:64px;height:64px;border-radius:50%;line-height:64px;">
                  <span style="font-size:32px;">✓</span>
                </div>
              </div>

              <h2 style="margin:0 0 16px 0;color:#0f172a;font-size:20px;text-align:center;">Application Received Successfully</h2>
              
              <p style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Dear <strong>${fullName}</strong>,</p>
              
              <p style="margin:0 0 24px 0;color:#475569;font-size:14px;line-height:1.6;">
                Thank you for applying for membership with the RMU Staff Welfare Fund. We have successfully received your application and it is currently under review.
              </p>
              
              <!-- Reference Box -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px 0;">
                <tr>
                  <td style="background-color:#f1f5f9;border-left:4px solid #3b82f6;padding:16px;border-radius:4px;">
                    <p style="margin:0 0 8px 0;color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;">Reference Number</p>
                    <p style="margin:0;color:#1e3a8a;font-size:18px;font-weight:700;font-family:'Courier New',monospace;">${referenceNumber}</p>
                  </td>
                </tr>
              </table>
              
              <div style="background-color:#dbeafe;border-left:4px solid#3b82f6;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0;color:#1e40af;font-size:13px;line-height:1.5;">
                  <strong>📋 What's Next?</strong><br>
                  Our team will review your application within 3-5 business days. You will receive an email notification once your application has been processed.
                </p>
              </div>
              
              <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">
                If you have any questions about your application, please keep your reference number handy and contact our support team.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:24px 32px;text-align:center;border-radius:0 0 12px 12px;border-top:1px solid #e2e8f0;">
              <p style="margin:0 0 8px 0;color:#64748b;font-size:12px;">
                RMU Staff Welfare Fund
              </p>
              <p style="margin:0;color:#94a3b8;font-size:11px;">
                This is an automated message, please do not reply to this email.
              </p>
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
 * Generate plain text for application confirmation
 */
function generateApplicationConfirmationText(fullName, referenceNumber) {
  return `
RMU Staff Welfare Fund - Application Received

Dear ${fullName},

Thank you for applying for membership with the RMU Staff Welfare Fund. We have successfully received your application and it is currently under review.

Reference Number: ${referenceNumber}

WHAT'S NEXT?
Our team will review your application within 3-5 business days. You will receive an email notification once your application has been processed.

If you have any questions about your application, please keep your reference number handy and contact our support team.

---
RMU Staff Welfare Fund
This is an automated message, please do not reply.
  `.trim();
}

/**
 * Generate HTML email template for application approval
 */
function generateApprovalEmailHTML(fullName, userEmail, tempPassword, loginUrl) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Application Approved</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background-color:#f8fafc;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#15803d 0%,#16a34a 100%);padding:32px;text-align:center;border-radius:12px 12px 0 0;">
              <div style="font-size:48px;margin-bottom:12px;">🎉</div>
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;">Congratulations!</h1>
              <p style="margin:8px 0 0 0;color:rgba(255,255,255,0.9);font-size:14px;">Your Application Has Been Approved</p>
            </td>
          </tr>
          
          <!-- Body -->
          <tr>
            <td style="padding:40px 32px;">
              <p style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Dear <strong>${fullName}</strong>,</p>
              
              <p style="margin:0 0 24px 0;color:#475569;font-size:14px;line-height:1.6;">
                We are pleased to inform you that your application for membership with the RMU Staff Welfare Fund has been <strong>approved</strong>! Welcome to our community.
              </p>

              <h3 style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Your Login Credentials</h3>
              
              <!-- Credentials Box -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px 0;">
                <tr>
                  <td style="background-color:#f1f5f9;border:2px solid #3b82f6;padding:20px;border-radius:8px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding-bottom:12px;">
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:12px;">Email / Username</p>
                          <p style="margin:0;color:#1e3a8a;font-size:15px;font-weight:600;">${userEmail}</p>
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:12px;">Temporary Password</p>
                          <p style="margin:0;color:#1e3a8a;font-size:15px;font-weight:600;font-family:'Courier New',monospace;">${tempPassword}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <div style="text-align:center;margin-bottom:24px;">
                <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#1e3a8a 0%,#3b82f6 100%);color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:600;font-size:15px;">
                  Login to Member Portal
                </a>
              </div>

              <!-- Important Notice -->
              <div style="background-color:#fef3c7;border-left:4px solid #f59e0b;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0 0 8px 0;color:#92400e;font-size:13px;font-weight:700;">
                  🔒 IMPORTANT: First Login Requirements
                </p>
                <p style="margin:0;color:#92400e;font-size:13px;line-height:1.5;">
                  You <strong>must change this temporary password</strong> when you first log in. For your security, you will be prompted to create a new password immediately upon your first login.
                </p>
              </div>

              <!-- Deduction Notice -->
              <div style="background-color:#dbeafe;border-left:4px solid #3b82f6;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0 0 8px 0;color:#1e40af;font-size:13px;font-weight:700;">
                  💰 Monthly Contribution Deduction
                </p>
                <p style="margin:0;color:#1e40af;font-size:13px;line-height:1.5;">
                  Please note that your monthly welfare contributions will be automatically deducted from your salary on the <strong>25th of every month</strong>.
                </p>
              </div>

              <h3 style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Next Steps</h3>
              <ol style="margin:0 0 24px 0;padding-left:20px;color:#475569;font-size:14px;line-height:1.8;">
                <li>Click the button above to access the Member Portal</li>
                <li>Log in using your email and temporary password</li>
                <li>Create a strong, secure password when prompted</li>
                <li>Complete your profile information</li>
                <li>Explore available benefits and services</li>
              </ol>

              <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">
                If you have any questions or need assistance, please don't hesitate to contact our support team.
              </p>

              <p style="margin:16px 0 0 0;color:#475569;font-size:14px;">
                Welcome aboard!<br>
                <strong>RMU Staff Welfare Fund Team</strong>
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:24px 32px;text-align:center;border-radius:0 0 12px 12px;border-top:1px solid #e2e8f0;">
              <p style="margin:0 0 8px 0;color:#64748b;font-size:12px;">
                RMU Staff Welfare Fund
              </p>
              <p style="margin:0;color:#94a3b8;font-size:11px;">
                This is an automated message, please do not reply to this email.
              </p>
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

Congratulations ${fullName}!

We are pleased to inform you that your application for membership with the RMU Staff Welfare Fund has been APPROVED! Welcome to our community.

YOUR LOGIN CREDENTIALS:
Email/Username: ${userEmail}
Temporary Password: ${tempPassword}

Login Here: ${loginUrl}

IMPORTANT - FIRST LOGIN REQUIREMENTS:
You MUST change this temporary password when you first log in. For your security, you will be prompted to create a new password immediately upon your first login.

MONTHLY CONTRIBUTION DEDUCTION:
Please note that your monthly welfare contributions will be automatically deducted from your salary on the 25th of every month.

NEXT STEPS:
1. Access the Member Portal using the link above
2. Log in using your email and temporary password
3. Create a strong, secure password when prompted
4. Complete your profile information
5. Explore available benefits and services

If you have any questions or need assistance, please don't hesitate to contact our support team.

Welcome aboard!
RMU Staff Welfare Fund Team

---
RMU Staff Welfare Fund
This is an automated message, please do not reply.
  `.trim();
}

/**
 * Generate HTML email template for password reset OTP
 */
function generatePasswordResetOTPHTML(fullName, otpCode) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Reset OTP</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background-color:#f8fafc;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#7c2d12 0%,#dc2626 100%);padding:32px;text-align:center;border-radius:12px 12px 0 0;">
              <div style="font-size:48px;margin-bottom:12px;">🔐</div>
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;">Password Reset Request</h1>
              <p style="margin:8px 0 0 0;color:rgba(255,255,255,0.9);font-size:14px;">Verification Code</p>
            </td>
          </tr>
          
          <!-- Body -->
          <tr>
            <td style="padding:40px 32px;">
              <p style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Hello <strong>${fullName}</strong>,</p>
              
              <p style="margin:0 0 24px 0;color:#475569;font-size:14px;line-height:1.6;">
                We received a request to reset your password. Use the verification code below to proceed with resetting your password:
              </p>
              
              <!-- OTP Code Box -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px 0;">
                <tr>
                  <td align="center" style="background-color:#f1f5f9;border:2px dashed #dc2626;border-radius:8px;padding:24px;">
                    <div style="font-size:40px;font-weight:700;color:#dc2626;letter-spacing:12px;font-family:'Courier New',monospace;">
                      ${otpCode}
                    </div>
                    <p style="margin:12px 0 0 0;color:#64748b;font-size:13px;">
                      This code expires in <strong>10 minutes</strong>
                    </p>
                  </td>
                </tr>
              </table>
              
              <!-- Security Notice -->
              <div style="background-color:#fef3c7;border-left:4px solid #f59e0b;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0;color:#92400e;font-size:13px;line-height:1.5;">
                  <strong>🔒 Security Notice:</strong> If you did not request a password reset, please ignore this email or contact your system administrator immediately. Your password will remain unchanged.
                </p>
              </div>
              
              <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">
                For security reasons, this code will expire in 10 minutes. If you need a new code, please submit another password reset request.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:24px 32px;text-align:center;border-radius:0 0 12px 12px;border-top:1px solid #e2e8f0;">
              <p style="margin:0 0 8px 0;color:#64748b;font-size:12px;">
                RMU Staff Welfare Fund - Security Team
              </p>
              <p style="margin:0;color:#94a3b8;font-size:11px;">
                This is an automated message, please do not reply to this email.
              </p>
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
 * Generate plain text for password reset OTP
 */
function generatePasswordResetOTPText(fullName, otpCode) {
  return `
RMU Staff Welfare Fund - Password Reset Verification Code

Hello ${fullName},

We received a request to reset your password. Use the verification code below to proceed:

Your OTP Code: ${otpCode}

This code expires in 10 minutes.

SECURITY NOTICE: If you did not request a password reset, please ignore this email or contact your system administrator immediately. Your password will remain unchanged.

For security reasons, this code will expire in 10 minutes. If you need a new code, please submit another password reset request.

---
RMU Staff Welfare Fund - Security Team
This is an automated message, please do not reply.
  `.trim();
}

/**
 * Generate HTML for OTP email template (legacy - keeping for backward compatibility)
 */
function generateOTPEmailHTML(name, otpCode) {
  return generatePasswordResetOTPHTML(name, otpCode);
}

/**
 * Generate plain text for OTP email (legacy - keeping for backward compatibility)
 */
function generateOTPEmailText(name, otpCode) {
  return generatePasswordResetOTPText(name, otpCode);
}
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Reset OTP</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background-color:#f8fafc;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1e3a8a 0%,#3b82f6 100%);padding:32px;text-align:center;border-radius:12px 12px 0 0;">
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;">RMU Staff Welfare Fund</h1>
              <p style="margin:8px 0 0 0;color:rgba(255,255,255,0.9);font-size:14px;">Password Reset Request</p>
            </td>
          </tr>
          
          <!-- Body -->
          <tr>
            <td style="padding:40px 32px;">
              <p style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Hello <strong>${name}</strong>,</p>
              
              <p style="margin:0 0 24px 0;color:#475569;font-size:14px;line-height:1.6;">
                We received a request to reset your password. Use the verification code below to proceed with resetting your password:
              </p>
              
              <!-- OTP Code Box -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px 0;">
                <tr>
                  <td align="center" style="background-color:#f1f5f9;border:2px dashed #3b82f6;border-radius:8px;padding:24px;">
                    <div style="font-size:36px;font-weight:700;color:#1e3a8a;letter-spacing:8px;font-family:'Courier New',monospace;">
                      ${otpCode}
                    </div>
                    <p style="margin:12px 0 0 0;color:#64748b;font-size:13px;">
                      This code expires in <strong>10 minutes</strong>
                    </p>
                  </td>
                </tr>
              </table>
              
              <!-- Security Notice -->
              <div style="background-color:#fef3c7;border-left:4px solid #f59e0b;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0;color:#92400e;font-size:13px;line-height:1.5;">
                  <strong>🔒 Security Notice:</strong> If you did not request a password reset, please ignore this email or contact your system administrator immediately.
                </p>
              </div>
              
              <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">
                For security reasons, this code will expire in 10 minutes. If you need a new code, please submit another password reset request.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:24px 32px;text-align:center;border-radius:0 0 12px 12px;border-top:1px solid #e2e8f0;">
              <p style="margin:0 0 8px 0;color:#64748b;font-size:12px;">
                RMU Staff Welfare Fund
              </p>
              <p style="margin:0;color:#94a3b8;font-size:11px;">
                This is an automated message, please do not reply to this email.
              </p>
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
 * Generate plain text email for OTP (fallback)
 */
function generateOTPEmailText(name, otpCode) {
  return `
RMU Staff Welfare Fund - Password Reset

Hello ${name},

We received a request to reset your password. Use the verification code below to proceed:

Your OTP Code: ${otpCode}

This code expires in 10 minutes.

SECURITY NOTICE: If you did not request a password reset, please ignore this email or contact your system administrator immediately.

---
RMU Staff Welfare Fund
This is an automated message, please do not reply.
  `.trim();
}

/**
 * Send password reset confirmation email
 * @param {string} recipientEmail - User's email address
 * @param {string} recipientName - User's full name
 */
async function sendPasswordResetConfirmation(recipientEmail, recipientName) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping confirmation email.');
    return;
  }

  try {
    const response = await resend.emails.send({
      from: `${FROM_NAME} <${SENDER_EMAIL}>`,
      to: recipientEmail,
      subject: 'Password Successfully Reset',
      html: generateResetConfirmationHTML(recipientName),
      text: generateResetConfirmationText(recipientName)
    });

    console.log('✅ Password reset confirmation email sent:', response);
    return response;
  } catch (error) {
    console.error('❌ Failed to send confirmation email:', error);
    // Don't throw - confirmation email failure shouldn't break the flow
  }
}

/**
 * Generate HTML for password reset confirmation
 */
function generateResetConfirmationHTML(name) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Reset Successful</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background-color:#f8fafc;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,0.1);">
          <tr>
            <td style="background:linear-gradient(135deg,#15803d 0%,#16a34a 100%);padding:32px;text-align:center;border-radius:12px 12px 0 0;">
              <div style="font-size:48px;margin-bottom:12px;">✓</div>
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;">Password Reset Successful</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:40px 32px;">
              <p style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Hello <strong>${name}</strong>,</p>
              <p style="margin:0 0 24px 0;color:#475569;font-size:14px;line-height:1.6;">
                Your password has been successfully reset. You can now log in to your account using your new password.
              </p>
              <div style="background-color:#dcfce7;border-left:4px solid#15803d;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0;color:#14532d;font-size:13px;line-height:1.5;">
                  <strong>🔒 Security Tip:</strong> For your account security, we recommend using a strong, unique password and not sharing it with anyone.
                </p>
              </div>
              <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">
                If you did not make this change, please contact your system administrator immediately.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;padding:24px 32px;text-align:center;border-radius:0 0 12px 12px;border-top:1px solid #e2e8f0;">
              <p style="margin:0 0 8px 0;color:#64748b;font-size:12px;">RMU Staff Welfare Fund</p>
              <p style="margin:0;color:#94a3b8;font-size:11px;">This is an automated message, please do not reply to this email.</p>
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
 * Generate plain text for password reset confirmation
 */
function generateResetConfirmationText(name) {
  return `
RMU Staff Welfare Fund - Password Reset Successful

Hello ${name},

Your password has been successfully reset. You can now log in to your account using your new password.

SECURITY TIP: For your account security, we recommend using a strong, unique password and not sharing it with anyone.

If you did not make this change, please contact your system administrator immediately.

---
RMU Staff Welfare Fund
This is an automated message, please do not reply.
  `.trim();
}

module.exports = {
  sendApplicationConfirmation,
  sendApplicationApproval,
  sendPasswordResetOTP,
  sendOTPEmail: sendPasswordResetOTP, // Legacy alias
  sendPasswordResetConfirmation
};
