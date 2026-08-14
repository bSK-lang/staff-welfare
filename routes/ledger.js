const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db-adapter');
const { authenticateToken, requireOwnerOrAdmin } = require('../middleware/auth');

// GET /api/ledger/:userId  – full financial ledger for one staff member
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, async (req, res) => {
  const db  = getDb();
  const uid = parseInt(req.params.userId);

  try {
    // Monthly Contributions
    const contributionsRow = await db.prepare(
      'SELECT COALESCE(SUM(amount),0) as total FROM monthly_contributions WHERE user_id=?'
    ).get(uid);
    const contributions = contributionsRow.total;

    // Loans
    const loanRows = await db.prepare(`
      SELECT l.amount_disbursed, l.amount_received, l.category_id,
             COALESCE(SUM(CASE WHEN r.type='recovery' THEN r.amount ELSE 0 END),0) as recovered,
             COALESCE(SUM(CASE WHEN r.type='refund'   THEN r.amount ELSE 0 END),0) as refunded
      FROM loans l
      LEFT JOIN loan_repayments r ON r.loan_id = l.id
      WHERE l.user_id = ? AND l.status IN ('active','closed')
      GROUP BY l.id
    `).all(uid);

    const loanDisbursed = loanRows.reduce((s, l) => s + l.amount_disbursed, 0);
    const loanReceived  = loanRows.reduce((s, l) => s + l.amount_received, 0);
    const loanRecovered = loanRows.reduce((s, l) => s + l.recovered, 0);
    const loanRefunded  = loanRows.reduce((s, l) => s + l.refunded, 0);
    const loanBalance   = Math.max(0, loanReceived - loanRecovered);

    // Benefits
    const benefitsRow = await db.prepare(
      'SELECT COALESCE(SUM(amount),0) as total FROM benefits_withdrawn WHERE user_id=?'
    ).get(uid);
    const benefitsWithdrawn = benefitsRow.total;

    // Overheads
    const overheads = await db.prepare(`
      SELECT scope, type, COALESCE(SUM(amount),0) as total
      FROM overheads WHERE user_id=? GROUP BY scope, type
    `).all(uid);
    const overheadSummary = { individual: { purchases:0, donations:0, loss:0 }, group: { purchases:0, donations:0, loss:0 } };
    overheads.forEach(o => { overheadSummary[o.scope][o.type] = o.total; });

    // ── Financial Formulas ────────────────────────────────────────────────────
    // Dividend = (Loan_Received - Loan_Disbursed) / (Accrued_Benefit - Benefits_Withdrawn)
    const profit          = loanReceived - loanDisbursed;
    const accruedBase     = contributions;  // base accrued benefit
    const denominator     = Math.max(accruedBase - benefitsWithdrawn, 1);
    const dividend        = profit / denominator;
    // Interest = Dividend * Profit
    const interest        = dividend * profit;
    // Accrued Benefit = Accrued_Benefit + Monthly_Contribution + Interest
    const accruedBenefit  = accruedBase + contributions + interest;
    // Revised Accrued Benefit = Accrued Benefit - Loan_Balance
    const revisedAccrued  = Math.max(0, accruedBenefit - loanBalance);

    // Monthly breakdown
    const monthly = await db.prepare(`
      SELECT month, amount FROM monthly_contributions WHERE user_id=? ORDER BY month DESC
    `).all(uid);

    res.json({
      user_id: uid,
      summary: {
        monthly_contribution_total: contributions,
        loan_disbursed:   loanDisbursed,
        loan_received:    loanReceived,
        loan_recovered:   loanRecovered,
        loan_refunded:    loanRefunded,
        loan_balance:     loanBalance,
        benefits_withdrawn: benefitsWithdrawn,
        profit,
        dividend,
        interest,
        accrued_benefit:  accruedBenefit,
        revised_accrued:  revisedAccrued,
      },
      overhead_summary: overheadSummary,
      monthly_contributions: monthly,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
