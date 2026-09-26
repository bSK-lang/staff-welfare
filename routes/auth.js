const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const { getDb, adaptQuery } = require('../database/db-adapter.js');
const { authenticateToken } = require('../middleware/auth.js');
const { validate } = require('../middleware/validate.js');
const {
  authLoginSchema,
  authAdminLoginSchema,
  authChangePasswordSchema,
  authSendOtpSchema,
  authResetPasswordSchema,
} = require('../schemas/index.js');

// POST /api/auth/login - Staff login (uses email/welfare ID)
router.post('/login', validate(authLoginSchema), async (req, res) => {
  const { email, password } = req.body;
  const db = getDb();

  try {
    // Find user by email or staff_number (case-insensitive)
    const query = adaptQuery(
      'SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(staff_number) = LOWER(?)', 
      [email, email]
    );
    const user = await db.get(query.sql, query.params);

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is deactivated. Contact admin.' });
    }

    // Check if password is NULL or undefined
    if (!user.password) {
      console.error('User has NULL password:', user.email);
      return res.status(500).json({ error: 'Account setup incomplete. Please contact admin.' });
    }

    const passwordMatch = bcrypt.compareSync(password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const profileQuery = adaptQuery('SELECT first_name, surname FROM profiles WHERE user_id = ?', [user.id]);
    const profile = await db.get(profileQuery.sql, profileQuery.params);

    const token = jwt.sign(
      { id: user.id, type: 'staff', staff_number: user.staff_number },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    res.json({
      token,
      must_change_password: Boolean(user.must_change_password),
      user: {
        id: user.id,
        staff_number: user.staff_number,
        email: user.email,
        type: 'staff',
        name: profile ? `${profile.first_name} ${profile.surname}` : user.staff_number
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/auth/admin-login - Admin login (uses username)
router.post('/admin-login', validate(authAdminLoginSchema), async (req, res) => {
  const { username, password } = req.body;

  // Guard against missing environment variables
  if (!process.env.JWT_SECRET) {
    console.error('❌ JWT_SECRET environment variable not set');
    return res.status(500).json({ error: 'Server configuration error. Contact administrator.' });
  }

  let db;
  try {
    console.log('🔍 Getting database connection...');
    db = getDb();
    if (!db) {
      throw new Error('Database connection failed');
    }
    console.log('✅ Database connection obtained');
  } catch (dbError) {
    console.error('❌ Database connection error:', dbError);
    return res.status(500).json({ 
      error: 'Database connection failed. Please try again.',
      debug: process.env.NODE_ENV === 'production' ? undefined : dbError.message 
    });
  }

  try {
    console.log('🔍 Searching for admin user:', username);
    
    // Find admin by username (case-insensitive) with timeout protection
    const query = adaptQuery('SELECT * FROM admins WHERE LOWER(username) = LOWER(?)', [username]);
    console.log('📝 Executing query:', query.sql, query.params);
    
    const admin = await Promise.race([
      db.get(query.sql, query.params),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Database query timeout')), 10000)
      )
    ]);
    
    console.log('📊 Admin search result:', admin ? 'Found' : 'Not found');

    if (!admin) {
      console.log('❌ Admin not found for username:', username);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (!admin.is_active) {
      console.log('❌ Admin account deactivated:', username);
      return res.status(403).json({ error: 'Account is deactivated. Contact system administrator.' });
    }

    if (!admin.password) {
      console.error('❌ Admin has NULL password:', admin.username);
      return res.status(500).json({ error: 'Account setup incomplete.' });
    }

    console.log('🔐 Verifying password...');
    let passwordMatch;
    try {
      passwordMatch = bcrypt.compareSync(password, admin.password);
    } catch (bcryptError) {
      console.error('❌ Bcrypt comparison error:', bcryptError);
      return res.status(500).json({ error: 'Password verification failed.' });
    }
    
    if (!passwordMatch) {
      console.log('❌ Password mismatch for admin:', username);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // ── MFA check ─────────────────────────────────────────────────────────────
    // If MFA is enabled, issue a short-lived mfa_token instead of a full JWT.
    // The client must present this token + a valid TOTP code to /admin-login-mfa.
    if (admin.mfa_enabled) {
      const mfaToken = jwt.sign(
        { id: admin.id, type: 'admin_mfa_pending' },
        process.env.JWT_SECRET,
        { expiresIn: '5m' }  // 5 minutes to complete TOTP step
      );
      return res.json({ mfa_required: true, mfa_token: mfaToken });
    }

    console.log('🎫 Generating JWT token...');
    let token;
    try {
      token = jwt.sign(
        { id: admin.id, type: 'admin', username: admin.username },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
      );
    } catch (jwtError) {
      console.error('❌ JWT signing error:', jwtError);
      return res.status(500).json({ error: 'Token generation failed.' });
    }

    console.log('📝 Logging admin login to audit log...');
    // Log admin login to audit log with error protection
    try {
      const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress || req.ip || 'unknown';
      const userAgent = req.headers['user-agent'] || 'Unknown';
      
      const auditQuery = adaptQuery(
        `INSERT INTO admin_audit_log (admin_id, action, ip_address, user_agent, session_token)
         VALUES (?, ?, ?, ?, ?)`,
        [admin.id, 'login', ipAddress, userAgent, token.substring(0, 20)]
      );
      
      await Promise.race([
        db.run(auditQuery.sql, auditQuery.params),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Audit log timeout')), 5000)
        )
      ]);
      console.log('✅ Audit log entry created');
    } catch (auditError) {
      console.error('⚠️  Audit log failed (non-critical):', auditError.message);
      // Don't fail the login for audit log issues
    }

    console.log('✅ Admin login successful for:', username);
    res.json({
      token,
      must_change_password: Boolean(admin.must_change_password),
      user: {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        type: 'admin',
        name: admin.full_name
      }
    });
  } catch (err) {
    console.error('❌ Admin login error:', err);
    console.error('Error stack:', err.stack);
    console.error('Request info:', {
      username: username || 'undefined',
      userAgent: req.headers['user-agent'],
      ip: req.ip || req.connection.remoteAddress
    });
    
    // Provide specific error messages for common issues
    if (err.message.includes('timeout')) {
      return res.status(500).json({ error: 'Request timeout. Please try again.' });
    }
    if (err.message.includes('connection')) {
      return res.status(500).json({ error: 'Database connection issue. Please try again.' });
    }
    
    res.status(500).json({ 
      error: 'Login failed. Please try again.',
      debug: process.env.NODE_ENV === 'production' ? undefined : err.message
    });
  }
});

// POST /api/auth/admin-login-mfa
// Step 2: verifies the TOTP code using the mfa_token from step 1.
// On success issues the full session JWT.
router.post('/admin-login-mfa', async (req, res) => {
  const { mfa_token, totp_code } = req.body;

  if (!mfa_token || !totp_code) {
    return res.status(400).json({ error: 'mfa_token and totp_code are required' });
  }
  if (!/^\d{6}$/.test(String(totp_code))) {
    return res.status(400).json({ error: 'totp_code must be a 6-digit number' });
  }

  let decoded;
  try {
    decoded = jwt.verify(mfa_token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'MFA token expired or invalid. Please log in again.' });
  }

  if (decoded.type !== 'admin_mfa_pending') {
    return res.status(401).json({ error: 'Invalid MFA token type' });
  }

  const db = getDb();
  try {
    const admin = await db.prepare(
      'SELECT id, username, email, full_name, is_active, must_change_password, mfa_secret, mfa_enabled FROM admins WHERE id = ?'
    ).get(decoded.id);

    if (!admin || !admin.is_active) {
      return res.status(401).json({ error: 'Account not found or deactivated' });
    }
    if (!admin.mfa_secret || !admin.mfa_enabled) {
      return res.status(400).json({ error: 'MFA is not configured for this account' });
    }

    const valid = speakeasy.totp.verify({
      secret:   admin.mfa_secret,
      encoding: 'base32',
      token:    String(totp_code),
      window:   1,
    });

    if (!valid) {
      return res.status(401).json({ error: 'Invalid authentication code. Please try again.' });
    }

    // Issue full session token
    const token = jwt.sign(
      { id: admin.id, type: 'admin', username: admin.username },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    // Audit log
    try {
      const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.ip || 'unknown';
      const ua = req.headers['user-agent'] || 'Unknown';
      const auditQ = adaptQuery(
        `INSERT INTO admin_audit_log (admin_id, action, ip_address, user_agent, session_token) VALUES (?,?,?,?,?)`,
        [admin.id, 'login', ip, ua, token.substring(0, 20)]
      );
      await db.run(auditQ.sql, auditQ.params);
    } catch { /* non-critical */ }

    res.json({
      token,
      must_change_password: Boolean(admin.must_change_password),
      user: {
        id:       admin.id,
        username: admin.username,
        email:    admin.email,
        type:     'admin',
        name:     admin.full_name,
      },
    });
  } catch (err) {
    console.error('admin-login-mfa error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/auth/change-password
router.post('/change-password', authenticateToken, validate(authChangePasswordSchema), async (req, res) => {
  const { current_password, new_password } = req.body;
  const db = getDb();

  try {
    console.log(`🔐 Change password request for user ID: ${req.user.id}, type: ${req.user.type}`);
    
    let user = null;
    let tableName = '';
    
    // Query the appropriate table based on user type
    if (req.user.type === 'admin') {
      tableName = 'admins';
      const adminQuery = adaptQuery('SELECT * FROM admins WHERE id = ?', [req.user.id]);
      user = await db.get(adminQuery.sql, adminQuery.params);
      console.log(`📝 Admin user found: ${user ? 'Yes' : 'No'}`);
    } else {
      tableName = 'users';
      const userQuery = adaptQuery('SELECT * FROM users WHERE id = ?', [req.user.id]);
      user = await db.get(userQuery.sql, userQuery.params);
      console.log(`📝 Staff user found: ${user ? 'Yes' : 'No'}`);
    }
    
    if (!user) {
      console.error(`❌ User not found in ${tableName} table for ID: ${req.user.id}`);
      return res.status(404).json({ error: 'User account not found' });
    }

    if (!user.password) {
      console.error(`❌ User has NULL password in ${tableName}:`, user.id);
      return res.status(500).json({ error: 'Account setup incomplete. Please contact administrator.' });
    }

    // Verify current password
    const passwordMatch = bcrypt.compareSync(current_password, user.password);
    if (!passwordMatch) {
      console.log(`❌ Current password incorrect for user ${user.id} (${req.user.type})`);
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    console.log('✅ Current password verified, updating to new password...');

    // Hash the new password
    const hash = bcrypt.hashSync(new_password, 12);
    
    // Update password and clear must_change_password flag
    const { usePostgres } = require('../database/db-adapter.js');
    let updateQuery;
    
    if (usePostgres) {
      updateQuery = adaptQuery(
        `UPDATE ${tableName} SET password = ?, must_change_password = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [hash, req.user.id]
      );
    } else {
      updateQuery = adaptQuery(
        `UPDATE ${tableName} SET password = ?, must_change_password = 0, updated_at = datetime('now') WHERE id = ?`,
        [hash, req.user.id]
      );
    }
    
    const result = await db.run(updateQuery.sql, updateQuery.params);
    console.log(`✅ Password updated successfully for ${req.user.type} user ${req.user.id}, rows affected: ${result.changes || 'unknown'}`);

    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    console.error('❌ Change password error:', err);
    console.error('Error stack:', err.stack);
    console.error('Request user:', req.user);
    res.status(500).json({ 
      error: 'Server error during password change. Please try again.',
      debug: process.env.NODE_ENV === 'production' ? undefined : err.message
    });
  }
});

// POST /api/auth/logout - Log admin logout
router.post('/logout', authenticateToken, async (req, res) => {
  const db = getDb();
  
  try {
    // Only log logout for admins
    if (req.user.type === 'admin') {
      // Try to find by session token first
      const token = req.headers.authorization?.split(' ')[1];
      const sessionToken = token ? token.substring(0, 20) : '';
      
      let recentLogin = null;
      
      // First try: match by session token
      if (sessionToken) {
        const sessionQuery = adaptQuery(`
          SELECT id FROM admin_audit_log 
          WHERE admin_id = ? 
            AND logout_time IS NULL 
            AND session_token = ?
          ORDER BY login_time DESC 
          LIMIT 1
        `, [req.user.id, sessionToken]);
        recentLogin = await db.get(sessionQuery.sql, sessionQuery.params);
      }
      
      // Fallback: if no match, get the most recent active session for this admin
      if (!recentLogin) {
        const fallbackQuery = adaptQuery(`
          SELECT id FROM admin_audit_log 
          WHERE admin_id = ? 
            AND logout_time IS NULL
          ORDER BY login_time DESC 
          LIMIT 1
        `, [req.user.id]);
        recentLogin = await db.get(fallbackQuery.sql, fallbackQuery.params);
      }
      
      if (recentLogin) {
        // Update that specific entry with logout time
        const updateQuery = adaptQuery(
          `UPDATE admin_audit_log 
           SET logout_time = datetime('now'), action = 'logout'
           WHERE id = ?`,
          [recentLogin.id]
        );
        await db.run(updateQuery.sql, updateQuery.params);
        console.log(`✅ Admin logout recorded for admin ${req.user.id}, session ${recentLogin.id}`);
      } else {
        console.log(`⚠️  No active login session found for admin ${req.user.id}`);
      }
    }
    
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/auth/send-otp - Step 1: Verify user identity and send OTP
router.post('/send-otp', validate(authSendOtpSchema), async (req, res) => {

  const { email, staffId, welfareId } = req.body;
  const db = getDb();

  try {
    console.log('🔍 Verifying user identity for OTP:', { email, staffId, welfareId });

    // First, find the user by email and welfare ID
    const userQuery = adaptQuery(`
      SELECT u.id, u.email, u.staff_number, u.is_active, p.other_names, p.surname
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE LOWER(u.email) = LOWER(?)
        AND LOWER(u.staff_number) = LOWER(?)
    `, [email, welfareId]);
    
    console.log('📝 User query:', userQuery.sql, userQuery.params);
    const user = await db.get(userQuery.sql, userQuery.params);
    console.log('📝 User found:', user ? 'Yes' : 'No');

    if (!user) {
      console.log('❌ No matching user found for email and welfare ID');
      return res.status(400).json({ 
        error: 'Invalid details provided. Please check your information and try again.',
        debug: 'User not found by email and welfare ID'
      });
    }

    // Verify the staff ID against the profile (works for both manually-added staff and those added via application)
    const profileQuery2 = adaptQuery(`
      SELECT staff_school_id
      FROM profiles
      WHERE user_id = ?
    `, [user.id]);

    console.log('📝 Profile staff ID query:', profileQuery2.sql, profileQuery2.params);
    const profile = await db.get(profileQuery2.sql, profileQuery2.params);
    console.log('📝 Profile found:', profile ? 'Yes' : 'No', profile);

    if (!profile || !profile.staff_school_id || profile.staff_school_id.toLowerCase() !== staffId.toLowerCase()) {
      console.log('❌ Staff ID does not match profile record');
      return res.status(400).json({ 
        error: 'Invalid details provided. Please check your information and try again.',
        debug: `Staff ID mismatch. Expected: ${profile?.staff_school_id}, Got: ${staffId}`
      });
    }

    if (!user.is_active) {
      console.log('❌ User account is deactivated');
      return res.status(403).json({ 
        error: 'Account is deactivated. Please contact administrator.' 
      });
    }

    // Generate secure 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    console.log('🔐 Generated OTP:', otpCode);

    // Hash the OTP for storage
    const otpHash = bcrypt.hashSync(otpCode, 10);

    // Set expiration to 10 minutes from now
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store OTP hash and expiration in database
    const { usePostgres } = require('../database/db-adapter.js');
    let updateQuery;
    
    if (usePostgres) {
      updateQuery = adaptQuery(`
        UPDATE users 
        SET reset_otp_hash = ?, 
            reset_otp_expires_at = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [otpHash, expiresAt.toISOString(), user.id]);
    } else {
      updateQuery = adaptQuery(`
        UPDATE users 
        SET reset_otp_hash = ?, 
            reset_otp_expires_at = ?,
            updated_at = datetime('now')
        WHERE id = ?
      `, [otpHash, expiresAt.toISOString(), user.id]);
    }

    await db.run(updateQuery.sql, updateQuery.params);
    console.log('✅ OTP hash saved to database');

    // Send OTP via email
    let emailSent = false;
    try {
      const { sendPasswordResetOTP } = require('../services/emailService.js');
      const fullName = user.other_names && user.surname 
        ? `${user.other_names} ${user.surname}` 
        : 'User';

      await sendPasswordResetOTP(user.email, fullName, otpCode);
      console.log('✅ OTP email sent successfully');
      emailSent = true;
    } catch (emailError) {
      console.error('❌ Failed to send OTP email:', emailError);
      
      // Clear the OTP from database since email failed
      const clearQuery = adaptQuery(`
        UPDATE users 
        SET reset_otp_hash = NULL, reset_otp_expires_at = NULL 
        WHERE id = ?
      `, [user.id]);
      await db.run(clearQuery.sql, clearQuery.params);

      return res.status(500).json({ 
        error: 'Failed to send verification email. Please try again later or contact administrator.' 
      });
    }

    if (emailSent) {
      res.json({
        success: true,
        message: 'OTP sent to your email address. Valid for 10 minutes.',
        expiresIn: 600 // seconds
      });
    }
  } catch (err) {
    console.error('❌ Send OTP error:', err);
    console.error('Error stack:', err.stack);
    res.status(500).json({ 
      error: 'Server error during verification. Please try again.',
      debug: err.message,
      stack: process.env.NODE_ENV === 'production' ? undefined : err.stack
    });
  }
});

// POST /api/auth/reset-password - Step 2: Verify OTP and reset password
router.post('/reset-password', validate(authResetPasswordSchema), async (req, res) => {
  const { email, otp, newPassword } = req.body;
  const db = getDb();

  try {
    console.log('🔍 Verifying OTP for password reset:', { email, otp: '******' });

    // Find user by email
    const userQuery = adaptQuery(`
      SELECT id, email, staff_number, reset_otp_hash, reset_otp_expires_at, is_active
      FROM users
      WHERE LOWER(email) = LOWER(?)
    `, [email]);
    
    const user = await db.get(userQuery.sql, userQuery.params);

    if (!user) {
      console.log('❌ User not found');
      return res.status(400).json({ error: 'Invalid request' });
    }

    if (!user.is_active) {
      console.log('❌ User account is deactivated');
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    if (!user.reset_otp_hash || !user.reset_otp_expires_at) {
      console.log('❌ No OTP found for user');
      return res.status(400).json({ error: 'No OTP request found. Please request a new OTP.' });
    }

    // Check if OTP has expired
    const expiresAt = new Date(user.reset_otp_expires_at);
    const now = new Date();

    if (now > expiresAt) {
      console.log('❌ OTP has expired');
      
      // Clear expired OTP
      const clearQuery = adaptQuery(`
        UPDATE users 
        SET reset_otp_hash = NULL, reset_otp_expires_at = NULL 
        WHERE id = ?
      `, [user.id]);
      await db.run(clearQuery.sql, clearQuery.params);

      return res.status(400).json({ 
        error: 'OTP has expired. Please request a new one.' 
      });
    }

    // Verify OTP
    const otpMatch = bcrypt.compareSync(otp, user.reset_otp_hash);
    if (!otpMatch) {
      console.log('❌ Invalid OTP provided');
      return res.status(400).json({ error: 'Invalid OTP. Please check and try again.' });
    }

    console.log('✅ OTP verified successfully');

    // Hash new password
    const newPasswordHash = bcrypt.hashSync(newPassword, 12);

    // Update password and clear OTP fields
    const { usePostgres } = require('../database/db-adapter.js');
    let updateQuery;
    
    if (usePostgres) {
      updateQuery = adaptQuery(`
        UPDATE users 
        SET password = ?,
            reset_otp_hash = NULL,
            reset_otp_expires_at = NULL,
            must_change_password = 0,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [newPasswordHash, user.id]);
    } else {
      updateQuery = adaptQuery(`
        UPDATE users 
        SET password = ?,
            reset_otp_hash = NULL,
            reset_otp_expires_at = NULL,
            must_change_password = 0,
            updated_at = datetime('now')
        WHERE id = ?
      `, [newPasswordHash, user.id]);
    }

    await db.run(updateQuery.sql, updateQuery.params);
    console.log('✅ Password updated successfully');

    // Send confirmation email (optional, don't fail if it errors)
    try {
      const profileQuery = adaptQuery('SELECT other_names, surname FROM profiles WHERE user_id = ?', [user.id]);
      const profile = await db.get(profileQuery.sql, profileQuery.params);
      const fullName = profile && profile.other_names && profile.surname
        ? `${profile.other_names} ${profile.surname}`
        : 'User';

      const { sendPasswordResetConfirmation } = require('../services/emailService.js');
      await sendPasswordResetConfirmation(user.email, fullName);
      console.log('✅ Password reset confirmation email sent');
    } catch (emailError) {
      console.error('⚠️  Failed to send confirmation email (non-critical):', emailError.message || emailError);
    }

    res.json({
      success: true,
      message: 'Password reset successfully. You can now log in with your new password.'
    });
  } catch (err) {
    console.error('❌ Reset password error:', err);
    res.status(500).json({ error: 'Server error during password reset. Please try again.' });
  }
});

module.exports = router;
