const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { getDb, adaptQuery } = require('../database/db-adapter');

// POST /api/auth/login
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { email, password } = req.body;
  const db = getDb();

  try {
    // Find user by email only (role-agnostic)
    const query = adaptQuery('SELECT * FROM users WHERE email = ?', [email]);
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

module.exports = router;
