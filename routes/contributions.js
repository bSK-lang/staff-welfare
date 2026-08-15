const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { getDb } = require('../database/db-adapter');
const { authenticateToken, requireAdmin, requireOwnerOrAdmin } = require('../middleware/auth');

// GET /api/contributions/:userId  - get all contributions for a user
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, async (req, res) => {
  const db = getDb();
  const userId = parseInt(req.params.userId);

  try {
    const contributions = await db.prepare(`
      SELECT mc.*, u.staff_number as recorded_by_staff
      FROM monthly_contributions mc
      LEFT JOIN users u ON u.id = mc.recorded_by
      WHERE mc.user_id = ?
      ORDER BY mc.month DESC
    `).all(userId);

    const total = contributions.reduce((sum, c) => sum + c.amount, 0);

    res.json({ contributions, total });
  } catch (err) {
    console.error('Contributions fetch error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/contributions - admin adds a contribution
router.post('/', authenticateToken, requireAdmin, [
  body('user_id').isInt({ min: 1 }),
  body('amount').isFloat({ min: 0.01 }),
  body('month').matches(/^\d{4}-\d{2}$/).withMessage('Month format must be YYYY-MM'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const { user_id, amount, month, notes } = req.body;

  try {
    // Check user exists
    const user = await db.prepare('SELECT id FROM users WHERE id = ? AND role = \'staff\'').get(user_id);
    if (!user) return res.status(404).json({ error: 'Staff member not found' });

    const result = await db.prepare(`
      INSERT INTO monthly_contributions (user_id, amount, month, notes, recorded_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(user_id, parseFloat(amount), month, notes || null, req.user.id);

    res.status(201).json({ id: result.lastInsertRowid, message: 'Contribution recorded' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/contributions/:id - admin removes a contribution
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const db = getDb();
  try {
    const result = await db.prepare('DELETE FROM monthly_contributions WHERE id = ?').run(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'Record not found' });
    res.json({ message: 'Contribution deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
