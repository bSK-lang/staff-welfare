const jwt = require('jsonwebtoken');
const { getDb, adaptQuery } = require('../database/db-adapter');

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Verify user still exists and is active
    const query = adaptQuery(
      'SELECT id, staff_number, email, role, is_active, must_change_password FROM users WHERE id = ?',
      [decoded.id]
    );
    getDb().get(query.sql, query.params).then(user => {
      if (!user || !user.is_active) {
        return res.status(401).json({ error: 'Account not found or deactivated' });
      }
      
      // Check if staff needs to change password (except for change-password endpoint)
      if (user.role === 'staff' && user.must_change_password === 1 && !req.path.includes('/change-password')) {
        return res.status(403).json({ 
          error: 'Password change required',
          must_change_password: true 
        });
      }
      
      req.user = user;
      next();
    }).catch(err => {
      return res.status(500).json({ error: 'Server error' });
    });
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

function requireStaff(req, res, next) {
  if (req.user.role !== 'staff' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Staff access required' });
  }
  next();
}

// Staff can only access their own records; admins can access any
function requireOwnerOrAdmin(req, res, next) {
  const targetUserId = parseInt(req.params.userId || req.params.id);
  if (req.user.role === 'admin' || req.user.id === targetUserId) {
    return next();
  }
  return res.status(403).json({ error: 'Access denied' });
}

module.exports = { authenticateToken, requireAdmin, requireStaff, requireOwnerOrAdmin };
