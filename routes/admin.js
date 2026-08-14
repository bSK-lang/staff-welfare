const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { getDb } = require('../database/schema');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// Generate secure random password
function generatePassword(length = 12) {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  const randomBytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    password += charset[randomBytes[i] % charset.length];
  }
  // Ensure it has at least one number and one special char
  if (!/\d/.test(password)) password = password.slice(0, -1) + '5';
  if (!/[!@#$%^&*]/.test(password)) password = password.slice(0, -1) + '@';
  return password;
}

// All routes require admin
router.use(authenticateToken, requireAdmin);

// ── User Management ──────────────────────────────────────────────────────────

// GET /api/admin/staff  – list all staff
router.get('/staff', (req, res) => {
  const db = getDb();
  const staff = db.prepare(`
    SELECT u.id, u.staff_number, u.email, u.is_active, u.created_at,
           p.first_name, p.surname, p.other_names, p.phone, p.account_number, p.next_of_kin
    FROM users u
    LEFT JOIN profiles p ON p.user_id = u.id
    WHERE u.role = 'staff'
    ORDER BY u.staff_number
  `).all();
  res.json(staff);
});

// POST /api/admin/staff  – create staff account
router.post('/staff', [
  body('staff_number').notEmpty().trim(),
  body('email').isEmail().normalizeEmail(),
  body('first_name').notEmpty().trim(),
  body('surname').notEmpty().trim(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const { staff_number, email, first_name, surname, other_names, phone, account_number, next_of_kin } = req.body;

  try {
    // Check uniqueness
    const exists = await db.get('SELECT id FROM users WHERE staff_number = ? OR email = ?', [staff_number, email]);
    if (exists) return res.status(409).json({ error: 'Staff number or email already exists' });

    // Generate secure temporary password
    const tempPassword = generatePassword(12);
    const hash = bcrypt.hashSync(tempPassword, 12);

    // Create user with must_change_password flag
    const user = await db.run(`
      INSERT INTO users (staff_number, email, password, role, must_change_password) 
      VALUES (?, ?, ?, 'staff', 1)
    `, [staff_number, email, hash]);

    await db.run(`
      INSERT INTO profiles (user_id, first_name, surname, other_names, phone, account_number, next_of_kin)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [user.lastID, first_name, surname, other_names || null,
       phone || null, account_number || null, next_of_kin || null]);

    res.status(201).json({ 
      id: user.lastID, 
      message: 'Staff account created',
      temporary_password: tempPassword,
      note: 'Share this password securely with the staff member. They will be required to change it on first login.'
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/admin/staff/:id  – update staff
router.put('/staff/:id', [
  body('first_name').optional().notEmpty().trim(),
  body('surname').optional().notEmpty().trim(),
  body('email').optional().isEmail().normalizeEmail(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const { first_name, surname, other_names, phone, account_number, next_of_kin, email } = req.body;

  const update = db.transaction(() => {
    if (email) {
      db.prepare("UPDATE users SET email = ?, updated_at = datetime('now') WHERE id = ?")
        .run(email, req.params.id);
    }
    db.prepare(`
      UPDATE profiles SET
        first_name    = COALESCE(?, first_name),
        surname       = COALESCE(?, surname),
        other_names   = COALESCE(?, other_names),
        phone         = COALESCE(?, phone),
        account_number= COALESCE(?, account_number),
        next_of_kin   = COALESCE(?, next_of_kin),
        updated_at    = datetime('now')
      WHERE user_id = ?
    `).run(first_name||null, surname||null, other_names||null,
           phone||null, account_number||null, next_of_kin||null, req.params.id);
  });

  update();
  res.json({ message: 'Staff updated' });
});

// PUT /api/admin/staff/:id/toggle  – activate / deactivate
router.put('/staff/:id/toggle', (req, res) => {
  const db = getDb();
  const user = db.prepare('SELECT is_active FROM users WHERE id = ? AND role = \'staff\'').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Staff not found' });

  const newStatus = user.is_active ? 0 : 1;
  db.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?")
    .run(newStatus, req.params.id);

  res.json({ is_active: newStatus, message: `Account ${newStatus ? 'activated' : 'deactivated'}` });
});

// PUT /api/admin/staff/:id/reset-password
router.put('/staff/:id/reset-password', [
  body('new_password').isLength({ min: 6 }),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const hash = bcrypt.hashSync(req.body.new_password, 12);
  db.prepare("UPDATE users SET password = ?, updated_at = datetime('now') WHERE id = ?")
    .run(hash, req.params.id);

  res.json({ message: 'Password reset successfully' });
});

// ── Global Ledger ────────────────────────────────────────────────────────────

// GET /api/admin/ledger  – system-wide financial summary
router.get('/ledger', (req, res) => {
  const db = getDb();

  const staffCount = db.prepare("SELECT COUNT(*) as n FROM users WHERE role='staff' AND is_active=1").get().n;

  const mc = db.prepare('SELECT COALESCE(SUM(amount),0) as total FROM monthly_contributions').get();

  const loans = db.prepare(`
    SELECT
      COALESCE(SUM(amount_disbursed),0)  as total_disbursed,
      COALESCE(SUM(amount_received),0)   as total_received,
      COALESCE(SUM(amount_recovered),0)  as total_recovered_stored
    FROM loans WHERE status IN ('active','closed')
  `).get();

  const actualRecovered = db.prepare(
    "SELECT COALESCE(SUM(amount),0) as total FROM loan_repayments WHERE type='recovery'"
  ).get();
  const actualRefunded = db.prepare(
    "SELECT COALESCE(SUM(amount),0) as total FROM loan_repayments WHERE type='refund'"
  ).get();

  const benefits = db.prepare('SELECT COALESCE(SUM(amount),0) as total FROM benefits_withdrawn').get();

  const overheads = db.prepare(`
    SELECT scope, type, COALESCE(SUM(amount),0) as total
    FROM overheads GROUP BY scope, type
  `).all();

  const overheadSummary = { individual: {}, group: {} };
  overheads.forEach(o => { overheadSummary[o.scope][o.type] = o.total; });

  const pendingLoans = db.prepare(`
    SELECT l.id, l.amount_disbursed, l.interest_rate, l.loan_term_months, l.created_at,
           lc.name as category, u.staff_number,
           p.first_name || ' ' || p.surname as staff_name
    FROM loans l
    JOIN loan_categories lc ON lc.id = l.category_id
    JOIN users u ON u.id = l.user_id
    LEFT JOIN profiles p ON p.user_id = l.user_id
    WHERE l.status = 'pending'
    ORDER BY l.created_at ASC
  `).all();

  const loanDisbursed  = loans.total_disbursed;
  const loanReceived   = loans.total_received;
  const benefitsWithdrawn = benefits.total;
  const contributions  = mc.total;

  // Dividend = (Loan_Received - Loan_Disbursed) / (Accrued_Benefit - Benefits_Withdrawn)
  // Simplified: accrued = contributions (base) — full formula needs per-staff ledger
  const profitNumerator   = loanReceived - loanDisbursed;
  const accrualDenominator = Math.max(contributions - benefitsWithdrawn, 1);
  const dividend = profitNumerator / accrualDenominator;
  const interest = dividend * profitNumerator;

  res.json({
    staff_count: staffCount,
    total_contributions: contributions,
    loan_disbursed: loanDisbursed,
    loan_received: loanReceived,
    loan_recovered: actualRecovered.total,
    loan_refunded: actualRefunded.total,
    benefits_withdrawn: benefitsWithdrawn,
    overhead_summary: overheadSummary,
    dividend,
    interest,
    profit: profitNumerator,
    pending_loans: pendingLoans,
  });
});

// GET /api/admin/ledger/staff  – per-staff financial summary
router.get('/ledger/staff', (req, res) => {
  const db = getDb();

  const staffList = db.prepare(`
    SELECT u.id, u.staff_number, p.first_name || ' ' || p.surname as name
    FROM users u
    LEFT JOIN profiles p ON p.user_id = u.id
    WHERE u.role = 'staff' AND u.is_active = 1
  `).all();

  const rows = staffList.map(s => {
    const mc   = db.prepare("SELECT COALESCE(SUM(amount),0) as t FROM monthly_contributions WHERE user_id=?").get(s.id).t;
    const ld   = db.prepare("SELECT COALESCE(SUM(amount_disbursed),0) as t FROM loans WHERE user_id=? AND status IN ('active','closed')").get(s.id).t;
    const lr   = db.prepare("SELECT COALESCE(SUM(amount_received),0) as t FROM loans WHERE user_id=? AND status IN ('active','closed')").get(s.id).t;
    const lrec = db.prepare("SELECT COALESCE(SUM(amount),0) as t FROM loan_repayments WHERE user_id=? AND type='recovery'").get(s.id).t;
    const bw   = db.prepare("SELECT COALESCE(SUM(amount),0) as t FROM benefits_withdrawn WHERE user_id=?").get(s.id).t;
    const lbal = Math.max(0, lr - lrec);

    return {
      ...s,
      contributions: mc,
      loan_disbursed: ld,
      loan_received: lr,
      loan_recovered: lrec,
      loan_balance: lbal,
      benefits_withdrawn: bw,
      accrued_benefit: mc,
      revised_accrued_benefit: Math.max(0, mc - lbal),
    };
  });

  res.json(rows);
});

// ── System Settings ──────────────────────────────────────────────────────────

// GET /api/admin/settings
router.get('/settings', (req, res) => {
  const settings = getDb().prepare('SELECT * FROM system_settings').all();
  res.json(settings);
});

// PUT /api/admin/settings/:key
router.put('/settings/:key', [
  body('value').notEmpty(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  db.prepare(`
    UPDATE system_settings SET value = ?, updated_by = ?, updated_at = datetime('now') WHERE key = ?
  `).run(req.body.value, req.user.id, req.params.key);

  res.json({ message: 'Setting updated' });
});

module.exports = router;
