const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { getDb } = require('../database/db-adapter.js');
const { authenticateToken, requireAdmin, requireOwnerOrAdmin } = require('../middleware/auth.js');
const { sendBenefitDecisionNotification } = require('../services/emailService.js');

// ─── Benefit Withdrawals (admin-recorded) ────────────────────────────────────

// POST /api/benefits — admin directly records a completed withdrawal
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

// DELETE /api/benefits/:id — admin deletes a withdrawal record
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

// ─── Benefit Requests (staff-initiated workflow) ──────────────────────────────

// POST /api/benefits/request — staff submits a benefit withdrawal request
router.post('/request', authenticateToken, [
  body('amount').isFloat({ min: 0.01 }),
  body('reason').trim().notEmpty().withMessage('Reason is required'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const userId = req.user.id;
  const { amount, reason } = req.body;

  try {
    // Check if there's already a pending request from this user
    const existing = await db.prepare(
      "SELECT id FROM benefit_requests WHERE user_id = ? AND status = 'pending'"
    ).get(userId);
    if (existing) {
      return res.status(400).json({ error: 'You already have a pending benefit withdrawal request. Please wait for it to be reviewed before submitting another.' });
    }

    const result = await db.prepare(`
      INSERT INTO benefit_requests (user_id, amount, reason)
      VALUES (?, ?, ?)
    `).run(userId, parseFloat(amount), reason.trim());

    res.status(201).json({ id: result.lastInsertRowid, message: 'Benefit withdrawal request submitted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/benefits/requests/all — admin gets all benefit requests
router.get('/requests/all', authenticateToken, requireAdmin, async (req, res) => {
  const db = getDb();
  try {
    const requests = await db.prepare(`
      SELECT br.*,
             p.first_name, p.surname, p.phone,
             u.staff_number, u.email,
             reviewer.staff_number as reviewed_by_staff,
             COALESCE(mc.total_contributions, 0) as total_contributions,
             COALESCE(lb.total_loans, 0) as total_loans,
             COALESCE(bw.total_withdrawn, 0) as total_withdrawn
      FROM benefit_requests br
      JOIN users u ON u.id = br.user_id
      LEFT JOIN profiles p ON p.user_id = br.user_id
      LEFT JOIN users reviewer ON reviewer.id = br.reviewed_by
      LEFT JOIN (
        SELECT user_id, SUM(amount) as total_contributions
        FROM monthly_contributions GROUP BY user_id
      ) mc ON mc.user_id = br.user_id
      LEFT JOIN (
        SELECT user_id, SUM(loan_balance) as total_loans
        FROM loans WHERE status = 'active' GROUP BY user_id
      ) lb ON lb.user_id = br.user_id
      LEFT JOIN (
        SELECT user_id, SUM(amount) as total_withdrawn
        FROM benefits_withdrawn GROUP BY user_id
      ) bw ON bw.user_id = br.user_id
      ORDER BY br.created_at DESC
    `).all();

    // Calculate revised accrued for each request
    const enriched = requests.map(r => ({
      ...r,
      revised_accrued: parseFloat(r.total_contributions) - parseFloat(r.total_loans) - parseFloat(r.total_withdrawn)
    }));

    res.json({ requests: enriched });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/benefits/requests/my — staff gets their own requests
router.get('/requests/my', authenticateToken, async (req, res) => {
  const db = getDb();
  try {
    const requests = await db.prepare(`
      SELECT * FROM benefit_requests
      WHERE user_id = ?
      ORDER BY created_at DESC
    `).all(req.user.id);

    res.json({ requests });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/benefits/requests/:id — admin approves or rejects a request
router.put('/requests/:id', authenticateToken, requireAdmin, [
  body('action').isIn(['approve', 'reject']).withMessage('Action must be approve or reject'),
  body('admin_notes').optional().trim(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const requestId = parseInt(req.params.id);
  const { action, admin_notes } = req.body;
  const newStatus = action === 'approve' ? 'approved' : 'rejected';

  try {
    // Fetch the request + staff details
    const request = await db.prepare(`
      SELECT br.*,
             p.first_name, p.surname,
             u.email, u.staff_number
      FROM benefit_requests br
      JOIN users u ON u.id = br.user_id
      LEFT JOIN profiles p ON p.user_id = br.user_id
      WHERE br.id = ?
    `).get(requestId);

    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'This request has already been reviewed' });
    }

    // Update the request status
    await db.prepare(`
      UPDATE benefit_requests
      SET status = ?, admin_notes = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(newStatus, admin_notes || null, req.user.id, requestId);

    // If approved, also record it as a completed withdrawal for the current month
    if (action === 'approve') {
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      await db.prepare(`
        INSERT INTO benefits_withdrawn (user_id, amount, month, notes, recorded_by)
        VALUES (?, ?, ?, ?, ?)
      `).run(request.user_id, parseFloat(request.amount), month,
             `Approved request #${requestId}${admin_notes ? ': ' + admin_notes : ''}`,
             req.user.id);
    }

    // Notify the staff member of the decision (non-blocking)
    const fullName = `${request.first_name} ${request.surname}`.trim();
    try {
      await sendBenefitDecisionNotification(
        request.email, fullName, action, parseFloat(request.amount), admin_notes || null
      );
      console.log(`✅ Benefit decision (${action}) email sent to ${request.email}`);
    } catch (emailErr) {
      console.error('❌ Failed to send benefit decision email:', emailErr);
    }

    res.json({ message: `Request ${newStatus} successfully` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/benefits/:userId — get completed withdrawals for a user (MUST be last — wildcard)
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

    const total = withdrawals.reduce((sum, w) => sum + parseFloat(w.amount), 0);
    res.json({ withdrawals, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
