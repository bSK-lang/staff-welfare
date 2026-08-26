const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { getDb } = require('../database/db-adapter.js');
const { authenticateToken, requireAdmin, requireOwnerOrAdmin } = require('../middleware/auth.js');

// GET /api/benefits/:userId
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, async (req, res) => {
  const db = getDb();
  const userId = parseInt(req.params.userId);

  try {
    const withdrawals = await db.prepare(`
      SELECT bw.*, u.staff_school_id,
             recorder.staff_number as recorded_by_staff
      FROM benefits_withdrawn bw
      LEFT JOIN profiles u ON u.user_id = bw.user_id
      LEFT JOIN users recorder ON recorder.id = bw.recorded_by
      WHERE bw.user_id = ?
      ORDER BY bw.month DESC
    `).all(userId);

    const total = withdrawals.reduce((sum, w) => sum + w.amount, 0);
    res.json({ withdrawals, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/benefits - admin records withdrawal
router.post('/', authenticateToken, requireAdmin, [
  body('user_id').isInt({ min: 1 }),
  body('amount').isFloat({ min: 0.01 }),
  body('month').matches(/^\d{4}-\d{2}$/),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const { user_id, amount, month, notes } = req.body;

  try {
    const user = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'staff'").get(user_id);
    if (!user) return res.status(404).json({ error: 'Staff member not found' });

    const result = await db.prepare(`
      INSERT INTO benefits_withdrawn (user_id, amount, month, notes, recorded_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(user_id, parseFloat(amount), month, notes || null, req.user.id);

    res.status(201).json({ id: result.lastInsertRowid, message: 'Benefit withdrawal recorded' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/benefits/:id
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const db = getDb();
  try {
    const result = await db.prepare('DELETE FROM benefits_withdrawn WHERE id = ?').run(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'Record not found' });
    res.json({ message: 'Record deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
