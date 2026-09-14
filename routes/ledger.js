const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db-adapter.js');
const { authenticateToken, requireOwnerOrAdmin } = require('../middleware/auth.js');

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

    // Loans (include interest rate for new loan balance calculation)
    const loanRows = await db.prepare(`
      SELECT l.id, l.amount_disbursed, l.amount_received, l.interest_rate, l.category_id
      FROM loans l
      WHERE l.user_id = ? AND l.status IN ('active','closed')
    `).all(uid);

    // Get repayments separately
    const repayments = await db.prepare(`
      SELECT loan_id, type, SUM(amount) as total
      FROM loan_repayments
      WHERE user_id = ?
      GROUP BY loan_id, type
    `).all(uid);

    // Build repayment map
    const repaymentMap = {};
    repayments.forEach(r => {
      if (!repaymentMap[r.loan_id]) repaymentMap[r.loan_id] = { recovered: 0, refunded: 0 };
      if (r.type === 'recovery') repaymentMap[r.loan_id].recovered = r.total;
      if (r.type === 'refund') repaymentMap[r.loan_id].refunded = r.total;
    });

    // Calculate totals
    let loanDisbursed = 0;
    let loanReceived = 0;
    let loanRecovered = 0;
    let loanRefunded = 0;
    let loanBalance = 0; // Using new formula

    loanRows.forEach(loan => {
      loanDisbursed += loan.amount_disbursed;
      loanReceived += loan.amount_received;
      const rep = repaymentMap[loan.id] || { recovered: 0, refunded: 0 };
      loanRecovered += rep.recovered;
      loanRefunded += rep.refunded;
      
      // Calculate loan balance: total owed minus repayments
      // Handle both old decimal format (0.10) and new whole number format (10)
      const rate = loan.interest_rate || 0;
      const ratePercent = rate < 1 ? rate * 100 : rate;
      const totalOwed = loan.amount_disbursed * (1 + ratePercent / 100);
      const loanRepaid = rep.recovered || 0;
      const thisLoanBalance = Math.max(0, totalOwed - loanRepaid);
      loanBalance += thisLoanBalance;
    });

    // Ensure loan balance is not negative
    loanBalance = Math.max(0, loanBalance);

    // Old calculation (commented for reference)
    // const loanBalance = Math.max(0, loanReceived - loanRecovered);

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
    // Accrued Benefit = Monthly_Contribution (no double-counting)
    const accruedBenefit  = contributions;
    
    // Revised Accrued Benefit = Accrued Benefit - Loan_Balance (allow negatives)
    console.log(`[LEDGER DEBUG] User ${uid}:`);
    console.log(`  accruedBenefit = ${accruedBenefit}`);
    console.log(`  loanBalance = ${loanBalance}`);
    console.log(`  calculation: ${accruedBenefit} - ${loanBalance} = ${accruedBenefit - loanBalance}`);
    
    const revisedAccrued  = accruedBenefit - loanBalance;
    console.log(`  revisedAccrued = ${revisedAccrued}`);
    
    // Debug logging for negative values
    if (revisedAccrued < 0) {
      console.log(`[LEDGER] ✅ Negative revised accrued detected: ${revisedAccrued}`);
    } else if (revisedAccrued === 0) {
      console.log(`[LEDGER] ⚠️  Zero revised accrued (Expected negative? Check calculation)`);
    }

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
    console.error('Ledger fetch error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
