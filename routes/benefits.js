const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { getDb } = require('../database/schema');
const { authenticateToken, requireAdmin, requireOwnerOrAdmin } = require('../middleware/auth');

// GET /api/benefits/:userId
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, (req, res) => {
  const db = getDb();
  const userId = parseInt(req.params.userId);

  const withdrawals = db.prepare(`
    SELECT bw.*, u.staff_number as recorded_by_staff
    FROM benefits_withdrawn bw
    LEFT JOIN users u ON u.id = bw.recorded_by
    WHERE bw.user_id = ?
    ORDER BY bw.month DESC
  `).all(userId);

  const total = withdrawals.reduce((sum, w) => sum + w.amount, 0);
  res.json({ withdrawals, total });
});

// POST /api/benefits - admin records withdrawal
router.post('/', authenticateToken, requireAdmin, [
  body('user_id').isInt({ min: 1 }),
  body('amount').isFloat({ min: 0.01 }),
  body('month').matches(/^\d{4}-\d{2}$/),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const { user_id, amount, month, notes } = req.body;

  const user = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'staff'").get(user_id);
  if (!user) return res.status(404).json({ error: 'Staff member not found' });

  const result = db.prepare(`
    INSERT INTO benefits_withdrawn (user_id, amount, month, notes, recorded_by)
    VALUES (?, ?, ?, ?, ?)
  `).run(user_id, parseFloat(amount), month, notes || null, req.user.id);

  res.status(201).json({ id: result.lastInsertRowid, message: 'Benefit withdrawal recorded' });
});

// DELETE /api/benefits/:id
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  const db = getDb();
  const result = db.prepare('DELETE FROM benefits_withdrawn WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Record not found' });
  res.json({ message: 'Record deleted' });
});

module.exports = router;
