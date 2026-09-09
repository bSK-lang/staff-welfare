// Safely import and initialize Resend
let resend = null;

try {
  const { Resend } = require('resend');
  
  // Initialize Resend with API key from environment
  if (!process.env.RESEND_API_KEY) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('⚠️  RESEND_API_KEY not set. Email functionality will be disabled.');
    }
  } else {
    resend = new Resend(process.env.RESEND_API_KEY);
    console.log('✅ Email service initialized successfully');
  }
} catch (error) {
  console.error('❌ Failed to initialize email service:', error.message);
  if (process.env.NODE_ENV !== 'production') {
    console.error('Stack:', error.stack);
  }
}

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
                Thank you for your interest in joining the RMU Staff Welfare Fund. Your membership application has been successfully submitted and is currently under review by our administration team.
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
                  <strong>📋 Next Steps</strong><br>
                  Your application will be reviewed within 3-5 business days. Once processed, you will receive a confirmation email with your account credentials and further instructions. Please keep this reference number for tracking purposes.
                </p>
              </div>
              
              <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">
                Should you have any inquiries regarding your application status, please contact the welfare office with your reference number.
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

Thank you for your interest in joining the RMU Staff Welfare Fund. Your membership application has been successfully submitted and is currently under review by our administration team.

Reference Number: ${referenceNumber}

NEXT STEPS:
Your application will be reviewed within 3-5 business days. Once processed, you will receive a confirmation email with your account credentials and further instructions. Please keep this reference number for tracking purposes.

Should you have any inquiries regarding your application status, please contact the welfare office with your reference number.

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
                We are delighted to inform you that your membership application to the RMU Staff Welfare Fund has been <strong>approved</strong>. Welcome to the RMU Staff Welfare Fund family! Your account has been successfully created, and you can now access member services and benefits.
              </p>

              <h3 style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Your Account Credentials</h3>
              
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
                  🔒 IMPORTANT: Password Security
                </p>
                <p style="margin:0;color:#92400e;font-size:13px;line-height:1.5;">
                  For security purposes, you <strong>must change your temporary password</strong> upon your first login. The system will automatically prompt you to create a new secure password.
                </p>
              </div>

              <!-- Deduction Notice -->
              <div style="background-color:#dbeafe;border-left:4px solid #3b82f6;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0 0 8px 0;color:#1e40af;font-size:13px;font-weight:700;">
                  💰 Monthly Contribution Information
                </p>
                <p style="margin:0;color:#1e40af;font-size:13px;line-height:1.5;">
                  Your monthly welfare contribution will be automatically deducted from your salary on the <strong>25th of each month</strong>. You can view your contribution history and account balance through the member portal.
                </p>
              </div>

              <h3 style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Getting Started</h3>
              <ol style="margin:0 0 24px 0;padding-left:20px;color:#475569;font-size:14px;line-height:1.8;">
                <li>Click the "Login to Member Portal" button above</li>
                <li>Enter your email and temporary password provided</li>
                <li>Create a new secure password when prompted</li>
                <li>Update your profile with complete information</li>
                <li>Familiarize yourself with available benefits and loan services</li>
              </ol>

              <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">
                For assistance or inquiries, please contact the Welfare Fund office during business hours. We are here to support you.
              </p>

              <p style="margin:16px 0 0 0;color:#475569;font-size:14px;">
                Best regards,<br>
                <strong>RMU Staff Welfare Fund Administration</strong>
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

We are delighted to inform you that your membership application to the RMU Staff Welfare Fund has been APPROVED. Welcome to the RMU Staff Welfare Fund family! Your account has been successfully created, and you can now access member services and benefits.

YOUR ACCOUNT CREDENTIALS:
Email/Username: ${userEmail}
Temporary Password: ${tempPassword}

Login Here: ${loginUrl}

IMPORTANT - PASSWORD SECURITY:
For security purposes, you MUST change your temporary password upon your first login. The system will automatically prompt you to create a new secure password.

MONTHLY CONTRIBUTION INFORMATION:
Your monthly welfare contribution will be automatically deducted from your salary on the 25th of each month. You can view your contribution history and account balance through the member portal.

GETTING STARTED:
1. Click the login link above to access the Member Portal
2. Enter your email and temporary password provided
3. Create a new secure password when prompted
4. Update your profile with complete information
5. Familiarize yourself with available benefits and loan services

For assistance or inquiries, please contact the Welfare Fund office during business hours. We are here to support you.

Best regards,
RMU Staff Welfare Fund Administration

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
                A password reset request has been initiated for your account. To proceed with resetting your password, please use the verification code provided below:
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
                  <strong>🔒 Security Notice:</strong> If you did not request this password reset, please disregard this email. Your account remains secure, and no changes have been made. For security concerns, contact the welfare office immediately.
                </p>
              </div>
              
              <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">
                This verification code is valid for 10 minutes only. If the code expires, you will need to submit a new password reset request through the login page.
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

A password reset request has been initiated for your account. To proceed with resetting your password, please use the verification code provided below:

Your OTP Code: ${otpCode}

This code expires in 10 minutes.

SECURITY NOTICE: If you did not request this password reset, please disregard this email. Your account remains secure, and no changes have been made. For security concerns, contact the welfare office immediately.

This verification code is valid for 10 minutes only. If the code expires, you will need to submit a new password reset request through the login page.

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

/**
 * Send loan approval notification email
 * @param {string} recipientEmail - Staff member's email address
 * @param {string} fullName - Staff member's full name
 * @param {number} approvedAmount - Approved loan amount
 * @param {string} categoryName - Loan category name
 * @param {number} interestRate - Interest rate percentage
 * @param {number} loanTermMonths - Loan term in months
 * @returns {Promise<Object>} Resend API response
 */
async function sendLoanApprovalNotification(recipientEmail, fullName, approvedAmount, categoryName, interestRate, loanTermMonths) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping loan approval email.');
    return;
  }

  try {
    const totalRepayment = approvedAmount * (1 + interestRate / 100);
    const monthlyPayment = totalRepayment / loanTermMonths;
    
    const response = await resend.emails.send({
      from: `${FROM_NAME} <${SENDER_EMAILS.support}>`,
      to: recipientEmail,
      subject: `Loan Application Approved - GHC ${approvedAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      html: generateLoanApprovalHTML(fullName, approvedAmount, categoryName, interestRate, loanTermMonths, totalRepayment, monthlyPayment),
      text: generateLoanApprovalText(fullName, approvedAmount, categoryName, interestRate, loanTermMonths, totalRepayment, monthlyPayment)
    });

    console.log('✅ Loan approval email sent:', response);
    return response;
  } catch (error) {
    console.error('❌ Failed to send loan approval email:', error);
    throw new Error('Failed to send loan approval notification.');
  }
}

/**
 * Send admin privileges granted notification email
 * @param {string} recipientEmail - Staff member's email address
 * @param {string} fullName - Staff member's full name
 * @param {string} adminUsername - Admin username
 * @param {string} tempPassword - Temporary admin password
 * @param {string} adminLoginUrl - Admin login page URL
 * @returns {Promise<Object>} Resend API response
 */
async function sendAdminPrivilegesGranted(recipientEmail, fullName, adminUsername, tempPassword, adminLoginUrl) {
  if (!resend) {
    console.warn('⚠️  Email service not configured. Skipping admin privileges email.');
    return;
  }

  try {
    const response = await resend.emails.send({
      from: `${FROM_NAME} <${SENDER_EMAILS.security}>`,
      to: recipientEmail,
      subject: 'Admin Privileges Granted - RMU Staff Welfare Fund',
      html: generateAdminPrivilegesHTML(fullName, adminUsername, tempPassword, adminLoginUrl),
      text: generateAdminPrivilegesText(fullName, adminUsername, tempPassword, adminLoginUrl)
    });

    console.log('✅ Admin privileges email sent:', response);
    return response;
  } catch (error) {
    console.error('❌ Failed to send admin privileges email:', error);
    throw new Error('Failed to send admin privileges notification.');
  }
}

/**
 * Generate HTML for loan approval email
 */
function generateLoanApprovalHTML(fullName, approvedAmount, categoryName, interestRate, loanTermMonths, totalRepayment, monthlyPayment) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Loan Approved</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background-color:#f8fafc;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#15803d 0%,#16a34a 100%);padding:32px;text-align:center;border-radius:12px 12px 0 0;">
              <div style="font-size:48px;margin-bottom:12px;">✅</div>
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;">Loan Application Approved</h1>
              <p style="margin:8px 0 0 0;color:rgba(255,255,255,0.9);font-size:14px;">Congratulations!</p>
            </td>
          </tr>
          
          <!-- Body -->
          <tr>
            <td style="padding:40px 32px;">
              <p style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Dear <strong>${fullName}</strong>,</p>
              
              <p style="margin:0 0 24px 0;color:#475569;font-size:14px;line-height:1.6;">
                We are pleased to inform you that your <strong>${categoryName}</strong> loan application has been <strong style="color:#16a34a;">APPROVED</strong>! The loan funds will be processed and disbursed according to the terms outlined below.
              </p>

              <h3 style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Loan Details</h3>
              
              <!-- Loan Details Box -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px 0;">
                <tr>
                  <td style="background-color:#f0f9ff;border:2px solid #0077be;padding:20px;border-radius:8px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding-bottom:12px;">
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:13px;">Loan Category</p>
                          <p style="margin:0;color:#0f172a;font-size:15px;font-weight:600;">${categoryName}</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom:12px;">
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:13px;">Approved Amount</p>
                          <p style="margin:0;color:#16a34a;font-size:20px;font-weight:700;">GHC ${approvedAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom:12px;">
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:13px;">Interest Rate</p>
                          <p style="margin:0;color:#0f172a;font-size:15px;font-weight:600;">${interestRate}%</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom:12px;">
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:13px;">Loan Term</p>
                          <p style="margin:0;color:#0f172a;font-size:15px;font-weight:600;">${loanTermMonths} months</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="border-top:2px solid #bae6fd;padding-top:12px;">
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:13px;">Monthly Repayment</p>
                          <p style="margin:0;color:#ea580c;font-size:18px;font-weight:700;">GHC ${monthlyPayment.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-top:8px;">
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:13px;">Total Repayment Amount</p>
                          <p style="margin:0;color:#16a34a;font-size:15px;font-weight:600;">GHC ${totalRepayment.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Next Steps -->
              <div style="background-color:#dbeafe;border-left:4px solid #0077be;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0 0 8px 0;color:#1e40af;font-size:14px;font-weight:700;">
                  📋 Next Steps
                </p>
                <ol style="margin:8px 0 0 0;padding-left:20px;color:#1e40af;font-size:13px;line-height:1.8;">
                  <li>The loan amount will be disbursed to your designated account within <strong>3-5 business days</strong></li>
                  <li>Monthly deductions will begin from your next salary payment</li>
                  <li>You can view your repayment schedule in the <strong>Member Portal</strong></li>
                  <li>Contact the welfare office for any questions or concerns</li>
                </ol>
              </div>

              <!-- Important Notice -->
              <div style="background-color:#fef3c7;border-left:4px solid #f59e0b;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0 0 8px 0;color:#92400e;font-size:13px;font-weight:700;">
                  ⚠️ Important Reminder
                </p>
                <p style="margin:0;color:#92400e;font-size:13px;line-height:1.5;">
                  Please ensure that you maintain regular salary payments to avoid any interruption in the automatic deduction process. Early repayment options are available - contact the welfare office for details.
                </p>
              </div>

              <p style="margin:0 0 16px 0;color:#475569;font-size:14px;line-height:1.6;">
                Thank you for your continued participation in the RMU Staff Welfare Fund. We are committed to supporting your financial well-being.
              </p>

              <p style="margin:0;color:#475569;font-size:14px;">
                Best regards,<br>
                <strong>RMU Staff Welfare Fund Administration</strong>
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
 * Generate plain text for loan approval email
 */
function generateLoanApprovalText(fullName, approvedAmount, categoryName, interestRate, loanTermMonths, totalRepayment, monthlyPayment) {
  return `
RMU Staff Welfare Fund - Loan Application Approved

Dear ${fullName},

We are pleased to inform you that your ${categoryName} loan application has been APPROVED! The loan funds will be processed and disbursed according to the terms outlined below.

LOAN DETAILS:
Loan Category: ${categoryName}
Approved Amount: GHC ${approvedAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
Interest Rate: ${interestRate}%
Loan Term: ${loanTermMonths} months
Monthly Repayment: GHC ${monthlyPayment.toLocaleString('en-US', { minimumFractionDigits: 2 })}
Total Repayment Amount: GHC ${totalRepayment.toLocaleString('en-US', { minimumFractionDigits: 2 })}

NEXT STEPS:
1. The loan amount will be disbursed to your designated account within 3-5 business days
2. Monthly deductions will begin from your next salary payment
3. You can view your repayment schedule in the Member Portal
4. Contact the welfare office for any questions or concerns

IMPORTANT REMINDER:
Please ensure that you maintain regular salary payments to avoid any interruption in the automatic deduction process. Early repayment options are available - contact the welfare office for details.

Thank you for your continued participation in the RMU Staff Welfare Fund. We are committed to supporting your financial well-being.

Best regards,
RMU Staff Welfare Fund Administration

---
RMU Staff Welfare Fund
This is an automated message, please do not reply.
  `.trim();
}

/**
 * Generate HTML for admin privileges granted email
 */
function generateAdminPrivilegesHTML(fullName, adminUsername, tempPassword, adminLoginUrl) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Privileges Granted</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background-color:#f8fafc;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%);padding:32px;text-align:center;border-radius:12px 12px 0 0;">
              <div style="font-size:48px;margin-bottom:12px;">👤</div>
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;">Admin Privileges Granted</h1>
              <p style="margin:8px 0 0 0;color:rgba(255,255,255,0.9);font-size:14px;">Welcome to the Administration Team</p>
            </td>
          </tr>
          
          <!-- Body -->
          <tr>
            <td style="padding:40px 32px;">
              <p style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Dear <strong>${fullName}</strong>,</p>
              
              <p style="margin:0 0 24px 0;color:#475569;font-size:14px;line-height:1.6;">
                You have been granted <strong>administrative access</strong> to the RMU Staff Welfare Fund management system. This grant you additional privileges to manage the welfare fund operations alongside your existing staff account.
              </p>

              <div style="background-color:#f0f9ff;border-left:4px solid #0077be;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0;color:#1e40af;font-size:13px;line-height:1.5;">
                  <strong>ℹ️ Dual Account Access:</strong> You will maintain your regular staff account for personal use. Your new admin credentials provide separate access to administrative functions.
                </p>
              </div>

              <h3 style="margin:0 0 16px 0;color:#0f172a;font-size:16px;">Your Admin Credentials</h3>
              
              <!-- Credentials Box -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px 0;">
                <tr>
                  <td style="background-color:#f8f9fa;border:2px solid #6366f1;padding:20px;border-radius:8px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding-bottom:12px;">
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:12px;">Admin Username</p>
                          <p style="margin:0;color:#6366f1;font-size:16px;font-weight:600;font-family:'Courier New',monospace;">${adminUsername}</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom:12px;">
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:12px;">Temporary Password</p>
                          <p style="margin:0;color:#6366f1;font-size:16px;font-weight:600;font-family:'Courier New',monospace;">${tempPassword}</p>
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <p style="margin:0 0 4px 0;color:#64748b;font-size:12px;">Admin Login URL</p>
                          <p style="margin:0;"><a href="${adminLoginUrl}" style="color:#6366f1;font-size:14px;text-decoration:underline;">${adminLoginUrl}</a></p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <div style="text-align:center;margin-bottom:24px;">
                <a href="${adminLoginUrl}" style="display:inline-block;background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%);color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:600;font-size:15px;">
                  Access Admin Dashboard
                </a>
              </div>

              <!-- Password Change Notice -->
              <div style="background-color:#fef3c7;border-left:4px solid #f59e0b;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0 0 8px 0;color:#92400e;font-size:13px;font-weight:700;">
                  🔒 IMPORTANT: Password Change Required
                </p>
                <p style="margin:0;color:#92400e;font-size:13px;line-height:1.5;">
                  For security purposes, you will be <strong>required to change this temporary password</strong> upon your first login to the admin dashboard. Please create a strong, unique password that you have not used elsewhere.
                </p>
              </div>

              <!-- Admin Responsibilities -->
              <div style="background-color:#dcfce7;border-left:4px solid #16a34a;padding:16px;margin-bottom:24px;border-radius:4px;">
                <p style="margin:0 0 8px 0;color:#14532d;font-size:13px;font-weight:700;">
                  📋 Admin Responsibilities
                </p>
                <ul style="margin:8px 0 0 0;padding-left:20px;color:#14532d;font-size:13px;line-height:1.8;">
                  <li>Manage member applications and accounts</li>
                  <li>Process loan applications and approvals</li>
                  <li>Monitor contributions and financial records</li>
                  <li>Generate reports and analytics</li>
                  <li>Maintain system security and data integrity</li>
                </ul>
              </div>

              <p style="margin:0 0 16px 0;color:#475569;font-size:14px;line-height:1.6;">
                If you have any questions about your admin access or need assistance with administrative functions, please contact the IT support team or the senior welfare administrator.
              </p>

              <p style="margin:0;color:#475569;font-size:14px;">
                Best regards,<br>
                <strong>RMU Staff Welfare Fund Administration</strong>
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
 * Generate plain text for admin privileges granted email
 */
function generateAdminPrivilegesText(fullName, adminUsername, tempPassword, adminLoginUrl) {
  return `
RMU Staff Welfare Fund - Admin Privileges Granted

Dear ${fullName},

You have been granted administrative access to the RMU Staff Welfare Fund management system. This grants you additional privileges to manage the welfare fund operations alongside your existing staff account.

DUAL ACCOUNT ACCESS: You will maintain your regular staff account for personal use. Your new admin credentials provide separate access to administrative functions.

YOUR ADMIN CREDENTIALS:
Admin Username: ${adminUsername}
Temporary Password: ${tempPassword}
Admin Login URL: ${adminLoginUrl}

IMPORTANT - PASSWORD CHANGE REQUIRED:
For security purposes, you will be REQUIRED to change this temporary password upon your first login to the admin dashboard. Please create a strong, unique password that you have not used elsewhere.

ADMIN RESPONSIBILITIES:
• Manage member applications and accounts
• Process loan applications and approvals
• Monitor contributions and financial records
• Generate reports and analytics
• Maintain system security and data integrity

If you have any questions about your admin access or need assistance with administrative functions, please contact the IT support team or the senior welfare administrator.

Best regards,
RMU Staff Welfare Fund Administration

---
RMU Staff Welfare Fund - Security Team
This is an automated message, please do not reply.
  `.trim();
}

module.exports = {
  sendApplicationConfirmation,
  sendApplicationApproval,
  sendPasswordResetOTP,
  sendOTPEmail: sendPasswordResetOTP, // Legacy alias
  sendPasswordResetConfirmation,
  sendLoanApprovalNotification,
  sendAdminPrivilegesGranted
};
