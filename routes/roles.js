'use strict';
/**
 * routes/roles.js
 * ───────────────
 * CRUD for admin_roles + sub-admin account management.
 * All endpoints require super admin (role_id = NULL).
 */

const express  = require('express');
const router   = express.Router();
const bcrypt   = require('bcryptjs');
const { getDb, adaptQuery } = require('../database/db-adapter.js');
const { authenticateToken, requireAdmin } = require('../middleware/auth.js');

// All routes here require a logged-in admin
router.use(authenticateToken, requireAdmin);

// Super admin guard — only admins without a role_id can manage roles/accounts
function requireSuperAdmin(req, res, next) {
  if (req.user.role_id) {
    return res.status(403).json({ error: 'Only super admins can manage roles and accounts' });
  }
  next();
}

// ── Available permissions list (single source of truth) ───────────────────────
const AVAILABLE_PERMISSIONS = [
  { key: 'record_contributions',       label: 'Record Contributions' },
  { key: 'record_loan_repayments',     label: 'Record Loan Repayments' },
  { key: 'record_loan_disbursements',  label: 'Record Loan Disbursements' },
  { key: 'record_benefits',            label: 'Record Benefits' },
  { key: 'approve_loans',              label: 'Approve / Reject Loans' },
  { key: 'view_ledger',                label: 'View Staff Ledger' },
  { key: 'view_reports',               label: 'View Financial Reports' },
  { key: 'manage_staff',               label: 'Manage Staff Accounts' },
  { key: 'manage_overheads',           label: 'Manage Overheads' },
];

// GET /api/roles/permissions — list all available permission keys
router.get('/permissions', (req, res) => {
  res.json(AVAILABLE_PERMISSIONS);
});

// ── Roles CRUD ────────────────────────────────────────────────────────────────

// GET /api/roles — list all roles
router.get('/', async (req, res) => {
  try {
    const roles = await getDb().prepare('SELECT * FROM admin_roles ORDER BY name ASC').all();
    // Parse permissions for each role
    const parsed = roles.map(r => ({
      ...r,
      permissions: Array.isArray(r.permissions)
        ? r.permissions
        : JSON.parse(r.permissions || '[]'),
    }));
    res.json(parsed);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/roles — create a role
router.post('/', requireSuperAdmin, async (req, res) => {
  const { name, permissions } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Role name is required' });
  if (!Array.isArray(permissions)) return res.status(400).json({ error: 'Permissions must be an array' });

  // Validate permission keys
  const validKeys = AVAILABLE_PERMISSIONS.map(p => p.key);
  const invalid = permissions.filter(p => !validKeys.includes(p));
  if (invalid.length) return res.status(400).json({ error: `Invalid permissions: ${invalid.join(', ')}` });

  try {
    const db = getDb();
    const permsJson = JSON.stringify(permissions);
    const result = await db.prepare(
      'INSERT INTO admin_roles (name, permissions) VALUES (?, ?)'
    ).run(name.trim(), permsJson);
    res.status(201).json({ id: result.lastInsertRowid, message: 'Role created' });
  } catch (err) {
    if (err.message.includes('unique') || err.message.includes('duplicate')) {
      return res.status(400).json({ error: 'A role with that name already exists' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/roles/:id — update a role
router.put('/:id', requireSuperAdmin, async (req, res) => {
  const { name, permissions } = req.body;
  const db = getDb();
  try {
    const role = await db.prepare('SELECT id FROM admin_roles WHERE id = ?').get(req.params.id);
    if (!role) return res.status(404).json({ error: 'Role not found' });

    const validKeys = AVAILABLE_PERMISSIONS.map(p => p.key);
    const invalid = (permissions || []).filter(p => !validKeys.includes(p));
    if (invalid.length) return res.status(400).json({ error: `Invalid permissions: ${invalid.join(', ')}` });

    await db.prepare(
      'UPDATE admin_roles SET name = ?, permissions = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(name.trim(), JSON.stringify(permissions || []), req.params.id);

    res.json({ message: 'Role updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/roles/:id — delete a role (only if no admins use it)
router.delete('/:id', requireSuperAdmin, async (req, res) => {
  const db = getDb();
  try {
    const inUse = await db.prepare('SELECT id FROM admins WHERE role_id = ?').get(req.params.id);
    if (inUse) return res.status(400).json({ error: 'Cannot delete a role that is assigned to an account' });

    await db.prepare('DELETE FROM admin_roles WHERE id = ?').run(req.params.id);
    res.json({ message: 'Role deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── Sub-admin account management ──────────────────────────────────────────────

// GET /api/roles/accounts — list all sub-admin accounts (non-super-admin)
router.get('/accounts', requireSuperAdmin, async (req, res) => {
  const db = getDb();
  try {
    const query = adaptQuery(`
      SELECT a.id, a.username, a.email, a.full_name, a.is_active, a.created_at,
             r.id as role_id, r.name as role_name, r.permissions
      FROM admins a
      LEFT JOIN admin_roles r ON r.id = a.role_id
      WHERE a.role_id IS NOT NULL
      ORDER BY a.created_at DESC
    `, []);
    const accounts = await db.all(query.sql, query.params);
    res.json(accounts.map(a => ({
      ...a,
      permissions: Array.isArray(a.permissions)
        ? a.permissions
        : JSON.parse(a.permissions || '[]'),
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/roles/accounts — create a sub-admin account
router.post('/accounts', requireSuperAdmin, async (req, res) => {
  const { username, email, full_name, password, role_id } = req.body;
  if (!username || !email || !full_name || !password || !role_id) {
    return res.status(400).json({ error: 'username, email, full_name, password and role_id are all required' });
  }
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const db = getDb();
  try {
    // Verify role exists
    const role = await db.prepare('SELECT id FROM admin_roles WHERE id = ?').get(role_id);
    if (!role) return res.status(400).json({ error: 'Role not found' });

    // Check uniqueness
    const existing = await db.prepare(
      'SELECT id FROM admins WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)'
    ).get(username, email);
    if (existing) return res.status(400).json({ error: 'Username or email already in use' });

    const hash = bcrypt.hashSync(password, 12);
    const result = await db.prepare(`
      INSERT INTO admins (username, email, full_name, password, role_id, must_change_password)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(username.trim(), email.trim().toLowerCase(), full_name.trim(), hash, role_id);

    res.status(201).json({ id: result.lastInsertRowid, message: 'Account created. User must change password on first login.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/roles/accounts/:id — update a sub-admin account
router.put('/accounts/:id', requireSuperAdmin, async (req, res) => {
  const { full_name, email, role_id, is_active, new_password } = req.body;
  const db = getDb();
  try {
    const account = await db.prepare('SELECT id, role_id FROM admins WHERE id = ?').get(req.params.id);
    if (!account) return res.status(404).json({ error: 'Account not found' });
    if (!account.role_id) return res.status(400).json({ error: 'Cannot edit super admin accounts from here' });

    if (role_id) {
      const role = await db.prepare('SELECT id FROM admin_roles WHERE id = ?').get(role_id);
      if (!role) return res.status(400).json({ error: 'Role not found' });
    }

    await db.prepare(`
      UPDATE admins SET
        full_name  = COALESCE(?, full_name),
        email      = COALESCE(?, email),
        role_id    = COALESCE(?, role_id),
        is_active  = COALESCE(?, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(full_name || null, email || null, role_id || null, is_active ?? null, req.params.id);

    if (new_password) {
      if (new_password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
      const hash = bcrypt.hashSync(new_password, 12);
      await db.prepare('UPDATE admins SET password = ?, must_change_password = 1 WHERE id = ?').run(hash, req.params.id);
    }

    res.json({ message: 'Account updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/roles/accounts/:id — delete a sub-admin account
router.delete('/accounts/:id', requireSuperAdmin, async (req, res) => {
  const db = getDb();
  try {
    const account = await db.prepare('SELECT id, role_id FROM admins WHERE id = ?').get(req.params.id);
    if (!account) return res.status(404).json({ error: 'Account not found' });
    if (!account.role_id) return res.status(400).json({ error: 'Cannot delete super admin accounts from here' });

    await db.prepare('DELETE FROM admins WHERE id = ?').run(req.params.id);
    res.json({ message: 'Account deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
