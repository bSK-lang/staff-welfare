const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { getDb } = require('../database/schema');
const { authenticateToken, requireAdmin, requireOwnerOrAdmin } = require('../middleware/auth');

// GET /api/loans/:userId - get all loans for a user
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, (req, res) => {
  const db = getDb();
  const userId = parseInt(req.params.userId);

  const loans = db.prepare(`
    SELECT l.*, lc.name as category_name,
           COALESCE(SUM(CASE WHEN lr.type = 'recovery' THEN lr.amount ELSE 0 END), 0) as total_recovered,
           COALESCE(SUM(CASE WHEN lr.type = 'refund'   THEN lr.amount ELSE 0 END), 0) as total_refunded
    FROM loans l
    JOIN loan_categories lc ON lc.id = l.category_id
    LEFT JOIN loan_repayments lr ON lr.loan_id = l.id
    WHERE l.user_id = ?
    GROUP BY l.id
    ORDER BY l.created_at DESC
  `).all(userId);

  // Compute live balance for each loan
  const enriched = loans.map(loan => ({
    ...loan,
    loan_balance: Math.max(0, loan.amount_received - loan.total_recovered),
  }));

  // Summary by category
  const categories = db.prepare('SELECT * FROM loan_categories').all();
  const summary = categories.map(cat => {
    const catLoans = enriched.filter(l => l.category_id === cat.id);
    return {
      category_id: cat.id,
      category_name: cat.name,
      total_disbursed: catLoans.reduce((s, l) => s + l.amount_disbursed, 0),
      total_received:  catLoans.reduce((s, l) => s + l.amount_received, 0),
      total_recovered: catLoans.reduce((s, l) => s + l.total_recovered, 0),
      total_refunded:  catLoans.reduce((s, l) => s + l.total_refunded, 0),
      total_balance:   catLoans.reduce((s, l) => s + l.loan_balance, 0),
      loans: catLoans
    };
  });

  res.json({ summary, loans: enriched });
});

// GET /api/loans/:userId/:loanId/repayments
router.get('/:userId/:loanId/repayments', authenticateToken, requireOwnerOrAdmin, (req, res) => {
  const db = getDb();
  const repayments = db.prepare(`
    SELECT lr.*, u.staff_number as recorded_by_staff
    FROM loan_repayments lr
    LEFT JOIN users u ON u.id = lr.recorded_by
    WHERE lr.loan_id = ? AND lr.user_id = ?
    ORDER BY lr.created_at DESC
  `).all(req.params.loanId, req.params.userId);
  res.json(repayments);
});

// POST /api/loans - staff applies / admin creates a loan
router.post('/', authenticateToken, [
  body('user_id').isInt({ min: 1 }),
  body('category_id').isInt({ min: 1, max: 9 }),
  body('amount_disbursed').isFloat({ min: 0.01 }),
  body('interest_rate').isFloat({ min: 0 }),
  body('loan_term_months').isInt({ min: 1 }),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const { user_id, category_id, amount_disbursed, interest_rate, loan_term_months, notes } = req.body;

  // Staff can only apply for their own loans
  if (req.user.role === 'staff' && req.user.id !== parseInt(user_id)) {
    return res.status(403).json({ error: 'You can only apply for your own loans' });
  }

  const user = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'staff'").get(user_id);
  if (!user) return res.status(404).json({ error: 'Staff member not found' });

  const status = req.user.role === 'admin' ? 'active' : 'pending';

  const result = db.prepare(`
    INSERT INTO loans (user_id, category_id, amount_disbursed, interest_rate, loan_term_months, status, notes, approved_by, disbursement_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    user_id,
    category_id,
    parseFloat(amount_disbursed),
    parseFloat(interest_rate),
    parseInt(loan_term_months),
    status,
    notes || null,
    req.user.role === 'admin' ? req.user.id : null,
    req.user.role === 'admin' ? new Date().toISOString().split('T')[0] : null
  );

  res.status(201).json({ id: result.lastInsertRowid, status, message: 'Loan created' });
});

// PUT /api/loans/:id/approve - admin approves a loan
router.put('/:id/approve', authenticateToken, requireAdmin, (req, res) => {
  const db = getDb();
  const loan = db.prepare("SELECT * FROM loans WHERE id = ?").get(req.params.id);
  if (!loan) return res.status(404).json({ error: 'Loan not found' });
  if (loan.status !== 'pending') return res.status(400).json({ error: 'Loan is not pending approval' });

  db.prepare(`
    UPDATE loans SET status = 'active', approved_by = ?, disbursement_date = date('now'),
    updated_at = datetime('now') WHERE id = ?
  `).run(req.user.id, req.params.id);

  res.json({ message: 'Loan approved and disbursed' });
});

// PUT /api/loans/:id/reject - admin rejects a loan
router.put('/:id/reject', authenticateToken, requireAdmin, (req, res) => {
  const db = getDb();
  db.prepare("UPDATE loans SET status = 'rejected', updated_at = datetime('now') WHERE id = ?")
    .run(req.params.id);
  res.json({ message: 'Loan rejected' });
});

// POST /api/loans/:id/repayment - admin records repayment
router.post('/:id/repayment', authenticateToken, requireAdmin, [
  body('amount').isFloat({ min: 0.01 }),
  body('type').isIn(['recovery', 'refund']),
  body('month').matches(/^\d{4}-\d{2}$/),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const loan = db.prepare('SELECT * FROM loans WHERE id = ?').get(req.params.id);
  if (!loan) return res.status(404).json({ error: 'Loan not found' });
  if (loan.status !== 'active') return res.status(400).json({ error: 'Loan is not active' });

  const { amount, type, month, notes } = req.body;

  db.prepare(`
    INSERT INTO loan_repayments (loan_id, user_id, amount, type, month, recorded_by, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(req.params.id, loan.user_id, parseFloat(amount), type, month, req.user.id, notes || null);

  // Check if loan is fully recovered
  const totals = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN type='recovery' THEN amount ELSE 0 END),0) as recovered
    FROM loan_repayments WHERE loan_id = ?
  `).get(req.params.id);

  if (totals.recovered >= loan.amount_received) {
    db.prepare("UPDATE loans SET status = 'closed', updated_at = datetime('now') WHERE id = ?")
      .run(req.params.id);
  }

  res.status(201).json({ message: 'Repayment recorded' });
});

// GET /api/loans/categories - get all loan categories
router.get('/categories/all', authenticateToken, (req, res) => {
  const categories = getDb().prepare('SELECT * FROM loan_categories').all();
  res.json(categories);
});

module.exports = router;
