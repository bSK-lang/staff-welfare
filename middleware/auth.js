const jwt = require('jsonwebtoken');
const { getDb, adaptQuery } = require('../database/db-adapter.js');

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Check if it's a staff or admin token
    if (decoded.type === 'admin') {
      // Verify admin still exists and is active
      const query = adaptQuery(
        'SELECT id, username, email, is_active, must_change_password, linked_staff_id, role_id FROM admins WHERE id = ?',
        [decoded.id]
      );
      getDb().get(query.sql, query.params).then(admin => {
        if (!admin || !admin.is_active) {
          return res.status(401).json({ error: 'Account not found or deactivated' });
        }
        
        req.user = {
          ...admin,
          type: 'admin'
        };
        next();
      }).catch(err => {
        return res.status(500).json({ error: 'Server error' });
      });
    } else {
      // Staff token - verify user still exists and is active
      const query = adaptQuery(
        'SELECT id, staff_number, email, is_active, must_change_password FROM users WHERE id = ?',
        [decoded.id]
      );
      getDb().get(query.sql, query.params).then(user => {
        if (!user || !user.is_active) {
          return res.status(401).json({ error: 'Account not found or deactivated' });
        }
        
        // Check if staff needs to change password (except for change-password endpoint)
        if (user.must_change_password === 1 && !req.path.includes('/change-password')) {
          return res.status(403).json({ 
            error: 'Password change required',
            must_change_password: true 
          });
        }
        
        req.user = {
          ...user,
          type: 'staff'
        };
        next();
      }).catch(err => {
        return res.status(500).json({ error: 'Server error' });
      });
    }
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.type !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

function requireStaff(req, res, next) {
  if (req.user.type !== 'staff' && req.user.type !== 'admin') {
    return res.status(403).json({ error: 'Staff access required' });
  }
  next();
}

// Staff can only access their own records; admins can access any
function requireOwnerOrAdmin(req, res, next) {
  const targetUserId = parseInt(req.params.userId || req.params.id);
  if (req.user.type === 'admin' || req.user.id === targetUserId) {
    return next();
  }
  return res.status(403).json({ error: 'Access denied' });
}

module.exports = { authenticateToken, requireAdmin, requireStaff, requireOwnerOrAdmin };
