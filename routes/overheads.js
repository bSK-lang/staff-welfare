const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db-adapter.js');
const { authenticateToken, requireAdmin, requireOwnerOrAdmin } = require('../middleware/auth.js');
const { requirePermission } = require('../middleware/permissions.js');
const { validate } = require('../middleware/validate.js');
const { overheadCreateSchema, idParamSchema } = require('../schemas/index.js');

// GET /api/overheads/:userId
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, async (req, res) => {
  const db = getDb();
  const userId = parseInt(req.params.userId);

  try {
    const overheads = await db.prepare(`
      SELECT o.*, u.staff_school_id,
             recorder.staff_number as recorded_by_staff
      FROM overheads o
      LEFT JOIN profiles u ON u.user_id = o.user_id
      LEFT JOIN users recorder ON recorder.id = o.recorded_by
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
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/overheads
router.post('/', authenticateToken, requireAdmin, requirePermission('manage_overheads'), validate(overheadCreateSchema), async (req, res) => {
  const db = getDb();
  const { user_id, scope, type, amount, month, description } = req.body;

  try {
    const user = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'staff'").get(user_id);
    if (!user) return res.status(404).json({ error: 'Staff member not found' });

    const result = await db.prepare(`
      INSERT INTO overheads (user_id, scope, type, amount, month, description, recorded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(user_id, scope, type, parseFloat(amount), month, description || null, req.user.id);

    res.status(201).json({ id: result.lastInsertRowid, message: 'Overhead recorded' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/overheads/:id
router.delete('/:id', authenticateToken, requireAdmin, requirePermission('manage_overheads'), validate(idParamSchema, 'params'), async (req, res) => {
  const db = getDb();
  try {
    const existing = await db.prepare('SELECT id FROM overheads WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Record not found' });
    await db.prepare('DELETE FROM overheads WHERE id = ?').run(req.params.id);
    res.json({ message: 'Overhead deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
