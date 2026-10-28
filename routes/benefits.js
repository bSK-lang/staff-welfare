const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db-adapter.js');
const { authenticateToken, requireAdmin, requireOwnerOrAdmin } = require('../middleware/auth.js');
const { requirePermission } = require('../middleware/permissions.js');
const { validate } = require('../middleware/validate.js');
const { getStaffFinancials } = require('../services/financials.js');
const {
  benefitWithdrawSchema,
  benefitRequestSchema,
  benefitReviewSchema,
  idParamSchema,
} = require('../schemas/index.js');
const { sendBenefitDecisionNotification } = require('../services/emailService.js');

// ─── Benefit Withdrawals (admin-recorded) ────────────────────────────────────

// POST /api/benefits — admin directly records a completed withdrawal
router.post('/', authenticateToken, requireAdmin, requirePermission('record_benefits'), validate(benefitWithdrawSchema), async (req, res) => {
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
router.delete('/:id', authenticateToken, requireAdmin, requirePermission('record_benefits'), validate(idParamSchema, 'params'), async (req, res) => {
  const db = getDb();
  try {
    const existing = await db.prepare('SELECT id FROM benefits_withdrawn WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Record not found' });
    await db.prepare('DELETE FROM benefits_withdrawn WHERE id = ?').run(req.params.id);
    res.json({ message: 'Record deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── Benefit Requests (staff-initiated workflow) ──────────────────────────────

// POST /api/benefits/request — staff submits a benefit withdrawal request
router.post('/request', authenticateToken, validate(benefitRequestSchema), async (req, res) => {
  const db = getDb();
  const userId = req.user.id;
  const { amount, reason } = req.body;
  const requestedAmount = parseFloat(amount);

  try {
    // ── Guard: amount must not exceed accrued benefit ─────────────
    const fin = await getStaffFinancials(db, userId);
    const accruedBenefit = fin.accrued_benefit;
    const revisedAccrued = fin.net_balance;

    if (requestedAmount > accruedBenefit) {
      return res.status(400).json({
        error: `Requested amount (${requestedAmount.toFixed(2)}) exceeds your accrued benefit (${accruedBenefit.toFixed(2)}).`,
        accrued_benefit: accruedBenefit
      });
    }

    // ── Guard: only one pending request at a time ─────────────────────────────
    const existing = await db.prepare(
      "SELECT id FROM benefit_requests WHERE user_id = ? AND status = 'pending'"
    ).get(userId);
    if (existing) {
      return res.status(400).json({ error: 'You already have a pending benefit withdrawal request. Please wait for it to be reviewed before submitting another.' });
    }

    const result = await db.prepare(`
      INSERT INTO benefit_requests (user_id, amount, reason)
      VALUES (?, ?, ?)
    `).run(userId, requestedAmount, reason.trim());

    res.status(201).json({ id: result.lastInsertRowid, message: 'Benefit withdrawal request submitted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/benefits/withdrawals/all — admin gets all recent benefit withdrawals
router.get('/withdrawals/all', authenticateToken, requireAdmin, async (req, res) => {
  const db = getDb();
  try {
    const withdrawals = await db.prepare(`
      SELECT bw.id, bw.user_id, bw.amount, bw.month, bw.notes, bw.created_at,
             u.staff_number as welfare_id,
             p.other_names, p.surname,
             a.full_name as recorded_by_name,
             a.username as recorded_by_username
      FROM benefits_withdrawn bw
      JOIN users u ON u.id = bw.user_id
      LEFT JOIN profiles p ON p.user_id = bw.user_id
      LEFT JOIN admins a ON a.id = bw.recorded_by
      ORDER BY bw.created_at DESC
      LIMIT 100
    `).all();

    const enriched = withdrawals.map(w => ({
      ...w,
      welfareId: w.welfare_id,
      staffName: `${w.other_names || ''} ${w.surname || ''}`.trim() || w.welfare_id
    }));

    res.json(enriched);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/benefits/requests/all — admin gets all benefit requests
router.get('/requests/all', authenticateToken, requireAdmin, async (req, res) => {
  const db = getDb();
  try {
    // Fetch all requests with basic staff info
    const requests = await db.prepare(`
      SELECT br.*,
             p.other_names, p.surname, p.phone,
             u.staff_number, u.email,
             reviewer.staff_number as reviewed_by_staff
      FROM benefit_requests br
      JOIN users u ON u.id = br.user_id
      LEFT JOIN profiles p ON p.user_id = br.user_id
      LEFT JOIN users reviewer ON reviewer.id = br.reviewed_by
      ORDER BY br.created_at DESC
    `).all();

    // Enrich each request with the staff member's net balance
    // using the same formula as the ledger route
    const enriched = await Promise.all(requests.map(async (r) => {
      try {
        const fin = await getStaffFinancials(db, r.user_id);
        return {
          ...r,
          accrued_benefit: fin.accrued_benefit,
          revised_accrued: fin.net_balance,
        };
      } catch (e) {
        return { ...r, accrued_benefit: 0, revised_accrued: 0 };
      }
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
router.put('/requests/:id', authenticateToken, requireAdmin, requirePermission('record_benefits'), validate(benefitReviewSchema), async (req, res) => {

  const db = getDb();
  const requestId = parseInt(req.params.id);
  const { action, admin_notes } = req.body;
  const newStatus = action === 'approve' ? 'approved' : 'rejected';

  try {
    // Fetch the request + staff details
    const request = await db.prepare(`
      SELECT br.*,
             p.other_names, p.surname,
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
             admin_notes ? admin_notes : null,
             req.user.id);
    }

    // Notify the staff member of the decision (non-blocking)
    const fullName = `${request.other_names || ''} ${request.surname || ''}`.trim();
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

// DELETE /api/benefits/requests/:id — admin deletes a benefit request
router.delete('/requests/:id', authenticateToken, requireAdmin, requirePermission('record_benefits'), validate(idParamSchema, 'params'), async (req, res) => {
  const db = getDb();
  try {
    const existing = await db.prepare('SELECT id FROM benefit_requests WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Request not found' });
    await db.prepare('DELETE FROM benefit_requests WHERE id = ?').run(req.params.id);
    res.json({ message: 'Request deleted' });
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
