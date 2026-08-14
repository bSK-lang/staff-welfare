const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { getDb } = require('../database/schema');
const { authenticateToken, requireAdmin, requireOwnerOrAdmin } = require('../middleware/auth');

// GET /api/overheads/:userId
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, (req, res) => {
  const db = getDb();
  const userId = parseInt(req.params.userId);

  const overheads = db.prepare(`
    SELECT o.*, u.staff_number as recorded_by_staff
    FROM overheads o
    LEFT JOIN users u ON u.id = o.recorded_by
    WHERE o.user_id = ?
    ORDER BY o.month DESC, o.scope, o.type
  `).all(userId);

  // Structured summary
  const summary = {
    individual: { purchases: 0, donations: 0, loss: 0 },
    group:      { purchases: 0, donations: 0, loss: 0 }
  };

  overheads.forEach(o => {
    summary[o.scope][o.type] += o.amount;
  });

  res.json({ overheads, summary });
});

// POST /api/overheads
router.post('/', authenticateToken, requireAdmin, [
  body('user_id').isInt({ min: 1 }),
  body('scope').isIn(['individual', 'group']),
  body('type').isIn(['purchases', 'donations', 'loss']),
  body('amount').isFloat({ min: 0.01 }),
  body('month').matches(/^\d{4}-\d{2}$/),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const { user_id, scope, type, amount, month, description } = req.body;

  const user = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'staff'").get(user_id);
  if (!user) return res.status(404).json({ error: 'Staff member not found' });

  const result = db.prepare(`
    INSERT INTO overheads (user_id, scope, type, amount, month, description, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(user_id, scope, type, parseFloat(amount), month, description || null, req.user.id);

  res.status(201).json({ id: result.lastInsertRowid, message: 'Overhead recorded' });
});

// DELETE /api/overheads/:id
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  const db = getDb();
  const result = db.prepare('DELETE FROM overheads WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Record not found' });
  res.json({ message: 'Overhead deleted' });
});

module.exports = router;
