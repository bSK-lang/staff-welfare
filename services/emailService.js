const { Resend } = require('resend');

// Initialize Resend with API key from environment
// Validate API key exists before initializing
if (!process.env.RESEND_API_KEY) {
  console.warn('⚠️  RESEND_API_KEY not set. Email functionality will be disabled.');
}

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// TODO: Replace with verified domain email after domain verification
// Current: Using Resend's test email for development
const SENDER_EMAIL = 'onboarding@resend.dev';
const FROM_NAME = 'RMU Staff Welfare Fund';

/**
 * Send OTP email for password reset
 * @param {string} recipientEmail - User's email address
 * @param {string} recipientName - User's full name
 * @param {string} otpCode - 6-digit OTP code
 * @returns {Promise<Object>} Resend API response
 */
async function sendOTPEmail(recipientEmail, recipientName, otpCode) {
  if (!resend) {
    throw new Error('Email service not configured. Please contact administrator.');
  }

  try {
    const response = await resend.emails.send({
      from: `${FROM_NAME} <${SENDER_EMAIL}>`,
      to: recipientEmail,
      subject: 'Password Reset - OTP Verification Code',
      html: generateOTPEmailHTML(recipientName, otpCode),
      text: generateOTPEmailText(recipientName, otpCode)
    });

    console.log('✅ OTP email sent successfully:', response);
    return response;
  } catch (error) {
    console.error('❌ Failed to send OTP email:', error);
    throw new Error('Failed to send verification email. Please try again.');
  }
}

/**
 * Generate HTML email template for OTP
 */
function generateOTPEmailHTML(name, otpCode) {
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
  sendOTPEmail,
  sendPasswordResetConfirmation
};
