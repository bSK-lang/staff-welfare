const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { getDb, adaptQuery } = require('../database/db-adapter');

// POST /api/auth/login
router.post('/login', [
  body('email').isEmail(),
  body('password').notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { email, password } = req.body;
  const db = getDb();

  try {
    // Find user by email (case-insensitive)
    const query = adaptQuery('SELECT * FROM users WHERE LOWER(email) = LOWER(?)', [email]);
    const user = await db.get(query.sql, query.params);

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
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
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const profileQuery = adaptQuery('SELECT first_name, surname FROM profiles WHERE user_id = ?', [user.id]);
    const profile = await db.get(profileQuery.sql, profileQuery.params);

    const token = jwt.sign(
      { id: user.id, role: user.role, staff_number: user.staff_number },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    // Log admin login to audit log
    if (user.role === 'admin') {
      const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress || req.ip;
      const userAgent = req.headers['user-agent'] || 'Unknown';
      
      await db.run(`
        INSERT INTO admin_audit_log (user_id, action, login_time, ip_address, user_agent, session_token)
        VALUES (?, ?, datetime('now'), ?, ?, ?)
      `, [user.id, 'login', ipAddress, userAgent, token.substring(0, 20)]);
    }

    res.json({
      token,
      must_change_password: Boolean(user.must_change_password),
      user: {
        id: user.id,
        staff_number: user.staff_number,
        email: user.email,
        role: user.role,
        name: profile ? `${profile.first_name} ${profile.surname}` : user.staff_number
      }
    });
  } catch (err) {
    console.error('Login error:', err);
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
    if (req.user.role === 'admin') {
      // Try to find by session token first
      const token = req.headers.authorization?.split(' ')[1];
      const sessionToken = token ? token.substring(0, 20) : '';
      
      let recentLogin = null;
      
      // First try: match by session token
      if (sessionToken) {
        recentLogin = await db.get(`
          SELECT id FROM admin_audit_log 
          WHERE user_id = ? 
            AND logout_time IS NULL 
            AND session_token = ?
          ORDER BY login_time DESC 
          LIMIT 1
        `, [req.user.id, sessionToken]);
      }
      
      // Fallback: if no match, get the most recent active session for this user
      if (!recentLogin) {
        recentLogin = await db.get(`
          SELECT id FROM admin_audit_log 
          WHERE user_id = ? 
            AND logout_time IS NULL
          ORDER BY login_time DESC 
          LIMIT 1
        `, [req.user.id]);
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
        console.log(`✅ Admin logout recorded for user ${req.user.id}, session ${recentLogin.id}`);
      } else {
        console.log(`⚠️  No active login session found for user ${req.user.id}`);
      }
    }
    
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
