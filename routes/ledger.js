'use strict';

const express = require('express');
const router  = express.Router();
const { getDb } = require('../database/db-adapter.js');
const { authenticateToken, requireOwnerOrAdmin } = require('../middleware/auth.js');
const { getStaffFinancials } = require('../services/financials.js');

// GET /api/ledger/:userId  – full financial ledger for one staff member
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, async (req, res) => {
  const db  = getDb();
  const uid = parseInt(req.params.userId, 10);

  try {
    const fin = await getStaffFinancials(db, uid);

    // Overheads (ledger-specific, not needed in admin summary)
    const overheads = await db.prepare(`
      SELECT scope, type, COALESCE(SUM(amount),0) as total
      FROM overheads WHERE user_id=? GROUP BY scope, type
    `).all(uid);
    const overheadSummary = {
      individual: { purchases: 0, donations: 0, loss: 0 },
      group:      { purchases: 0, donations: 0, loss: 0 },
    };
    overheads.forEach(o => {
      if (overheadSummary[o.scope]) overheadSummary[o.scope][o.type] = parseFloat(o.total) || 0;
    });

    // Per-month interest breakdown
    const interestMonthly = await db.prepare(
      'SELECT period, dividend_per_share, interest_amount FROM interest_allocations WHERE user_id=? ORDER BY period ASC'
    ).all(uid);

    // Monthly contributions list
    const monthly = await db.prepare(
      'SELECT month, amount FROM monthly_contributions WHERE user_id=? ORDER BY month DESC'
    ).all(uid);

    res.json({
      user_id: uid,
      summary: {
        monthly_contribution_total: fin.contributions,
        loan_disbursed:             fin.loan_disbursed,
        loan_received:              fin.loan_received,
        loan_recovered:             fin.loan_recovered,
        loan_refunded:              fin.loan_refunded,
        loan_balance:               fin.loan_balance,
        benefits_withdrawn:         fin.benefits_withdrawn,
        profit:                     fin.profit,
        dividend:                   fin.dividend,
        interest:                   fin.interest_allocated,
        accrued_benefit:            fin.accrued_benefit,
        revised_accrued:            fin.net_balance,
      },
      overhead_summary:      overheadSummary,
      monthly_contributions: monthly,
      interest_monthly:      interestMonthly,
    });
  } catch (err) {
    console.error('Ledger fetch error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
