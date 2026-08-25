const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { getDb, adaptQuery } = require('../database/db-adapter');

// POST /api/auth/login - Staff login (uses email/welfare ID)
router.post('/login', [
  body('email').notEmpty(),
  body('password').notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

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
router.post('/admin-login', [
  body('username').notEmpty(),
  body('password').notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { username, password } = req.body;
  const db = getDb();

  try {
    // Find admin by username (case-insensitive)
    const query = adaptQuery('SELECT * FROM admins WHERE LOWER(username) = LOWER(?)', [username]);
    const admin = await db.get(query.sql, query.params);

    if (!admin) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (!admin.is_active) {
      return res.status(403).json({ error: 'Account is deactivated. Contact system administrator.' });
    }

    if (!admin.password) {
      console.error('Admin has NULL password:', admin.username);
      return res.status(500).json({ error: 'Account setup incomplete.' });
    }

    const passwordMatch = bcrypt.compareSync(password, admin.password);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: admin.id, type: 'admin', username: admin.username },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    // Log admin login to audit log
    const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress || req.ip;
    const userAgent = req.headers['user-agent'] || 'Unknown';
    
    const auditQuery = adaptQuery(
      `INSERT INTO admin_audit_log (admin_id, action, ip_address, user_agent, session_token)
       VALUES (?, ?, ?, ?, ?)`,
      [admin.id, 'login', ipAddress, userAgent, token.substring(0, 20)]
    );
    await db.run(auditQuery.sql, auditQuery.params);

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
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/auth/change-password
const { authenticateToken } = require('../middleware/auth');
router.post('/change-password', authenticateToken, [
  body('current_password').notEmpty(),
  body('new_password').isLength({ min: 6 })
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { current_password, new_password } = req.body;
  const db = getDb();

  try {
    const userQuery = adaptQuery('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const user = await db.get(userQuery.sql, userQuery.params);
    
    if (!bcrypt.compareSync(current_password, user.password)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const hash = bcrypt.hashSync(new_password, 12);
    const updateQuery = adaptQuery(
      'UPDATE users SET password = ?, must_change_password = 0, updated_at = datetime(\'now\') WHERE id = ?',
      [hash, req.user.id]
    );
    await db.run(updateQuery.sql, updateQuery.params);

    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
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

  }
});

// POST /api/auth/verify-identity - Verify user identity for password reset
router.post('/verify-identity', [
  body('email').isEmail().withMessage('Valid email is required'),
  body('staff_id').notEmpty().withMessage('Staff ID is required'),
  body('welfare_id').notEmpty().withMessage('Welfare ID is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: 'All fields are required and must be valid' });
  }

  const { email, staff_id, welfare_id } = req.body;
  const db = getDb();

  try {
    // Query to find user where ALL three fields match (case-insensitive)
    const query = adaptQuery(`
      SELECT u.id, u.email, u.staff_number, p.first_name, p.surname, p.employee_id
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE LOWER(u.email) = LOWER(?)
        AND LOWER(u.staff_number) = LOWER(?)
        AND LOWER(p.employee_id) = LOWER(?)
    `, [email, welfare_id, staff_id]);
    
    const user = await db.get(query.sql, query.params);

    if (!user) {
      // Don't reveal which field(s) didn't match for security
      return res.status(404).json({ 
        verified: false,
        error: 'The provided information does not match our records' 
      });
    }

    // All fields matched - return verified with user info
    const fullName = user.first_name && user.surname 
      ? `${user.first_name} ${user.surname}` 
      : 'Unknown User';

    res.json({
      verified: true,
      full_name: fullName,
      email: user.email,
      welfare_id: user.staff_number,
      staff_id: user.employee_id
    });
  } catch (err) {
    console.error('Identity verification error:', err);
    res.status(500).json({ error: 'Server error during verification' });
  }
});

module.exports = router;
