'use strict';
/**
 * middleware/permissions.js
 * ─────────────────────────
 * Permission-based access control for admin routes.
 *
 * Usage:
 *   router.post('/contributions', requirePermission('record_contributions'), handler)
 *
 * Admins with role_id = NULL are super admins — they pass every check.
 * Admins with a role must have the required permission string in their
 * role's permissions array.
 *
 * Available permission keys (keep in sync with admin.html UI):
 *   record_contributions
 *   record_loan_repayments
 *   record_loan_disbursements
 *   record_benefits
 *   view_reports
 *   manage_staff
 *   approve_loans
 *   view_ledger
 *   manage_overheads
 */

const { getDb, adaptQuery } = require('../database/db-adapter.js');

/**
 * Returns middleware that checks the logged-in admin has `permission`.
 * Super admins (role_id = NULL) always pass.
 */
function requirePermission(permission) {
  return async (req, res, next) => {
    try {
      // Must be an admin first
      if (!req.user || req.user.type !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
      }

      // Super admins (no role assigned) have full access
      if (!req.user.role_id) return next();

      // Fetch permissions for this role
      const query = adaptQuery(
        'SELECT permissions FROM admin_roles WHERE id = ?',
        [req.user.role_id]
      );
      const role = await getDb().get(query.sql, query.params);

      if (!role) {
        return res.status(403).json({ error: 'Role not found' });
      }

      // permissions may be a JSON string (SQLite) or already an array (PostgreSQL)
      const perms = Array.isArray(role.permissions)
        ? role.permissions
        : JSON.parse(role.permissions || '[]');

      if (!perms.includes(permission)) {
        return res.status(403).json({
          error: `Your role does not have permission to: ${permission.replace(/_/g, ' ')}`,
        });
      }

      next();
    } catch (err) {
      console.error('Permission check error:', err);
      res.status(500).json({ error: 'Server error during permission check' });
    }
  };
}

/**
 * Attaches the admin's permissions array to req.user.permissions.
 * Call this after authenticateToken for routes that need to know
 * what the current admin can do (e.g. to build the UI menu).
 */
async function attachPermissions(req, res, next) {
  try {
    if (!req.user || req.user.type !== 'admin') return next();

    if (!req.user.role_id) {
      req.user.permissions = null; // null = super admin = all permissions
      req.user.role_name   = 'Super Admin';
      return next();
    }

    const query = adaptQuery(
      'SELECT name, permissions FROM admin_roles WHERE id = ?',
      [req.user.role_id]
    );
    const role = await getDb().get(query.sql, query.params);
    if (role) {
      req.user.permissions = Array.isArray(role.permissions)
        ? role.permissions
        : JSON.parse(role.permissions || '[]');
      req.user.role_name = role.name;
    } else {
      req.user.permissions = [];
      req.user.role_name   = 'Unknown';
    }
    next();
  } catch (err) {
    console.error('attachPermissions error:', err);
    next(); // non-fatal
  }
}

module.exports = { requirePermission, attachPermissions };
