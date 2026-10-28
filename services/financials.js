/**
 * services/financials.js
 * ──────────────────────────────────────────────────────────────────────────
 * Single source of truth for all per-staff financial calculations.
 * Every route that needs accrued benefit, loan balance, net balance, etc.
 * should call getStaffFinancials(db, userId) instead of reimplementing the
 * formulas inline.
 *
 * Formulas
 * ─────────
 *  interest_rate normalisation : rate < 1  → treat as old decimal (×100)
 *                                 rate >= 1 → already a percentage
 *  total_owed (per loan)        : amount_disbursed × (1 + ratePercent / 100)
 *  net_recovered (per loan)     : total_recovered − total_refunded
 *  loan_balance (per loan)      : max(0, total_owed − net_recovered)
 *  total_loan_balance           : Σ loan_balance
 *  accrued_benefit              : contributions + interest_allocated + total_refunded − benefits_withdrawn
 *  net_balance (revised)        : accrued_benefit − total_loan_balance
 */

'use strict';

/**
 * Compute the full financial summary for one staff member.
 *
 * @param {object} db     - DB adapter (from getDb())
 * @param {number} userId - staff user id
 * @returns {Promise<object>} financials object (see return shape below)
 */
async function getStaffFinancials(db, userId) {
  const uid = parseInt(userId, 10);

  // ── Raw DB fetches ────────────────────────────────────────────────────────

  const [
    contributionsRow,
    benefitsRow,
    interestRow,
    loanRows,
    repaymentRows,
  ] = await Promise.all([
    db.prepare('SELECT COALESCE(SUM(amount),0) AS total FROM monthly_contributions WHERE user_id=?').get(uid),
    db.prepare('SELECT COALESCE(SUM(amount),0) AS total FROM benefits_withdrawn WHERE user_id=?').get(uid),
    db.prepare(
      'SELECT COALESCE(SUM(interest_amount),0) AS total, MAX(dividend_per_share) AS latest_dividend FROM interest_allocations WHERE user_id=?'
    ).get(uid),
    db.prepare(
      "SELECT id, amount_disbursed, amount_received, interest_rate, status FROM loans WHERE user_id=? AND status IN ('active','closed')"
    ).all(uid),
    db.prepare(
      'SELECT loan_id, type, SUM(amount) AS total FROM loan_repayments WHERE user_id=? GROUP BY loan_id, type'
    ).all(uid),
  ]);

  // ── Parse scalars ─────────────────────────────────────────────────────────

  const contributions     = parseFloat(contributionsRow.total)  || 0;
  const benefitsWithdrawn = parseFloat(benefitsRow.total)       || 0;
  const interestAllocated = parseFloat(interestRow.total)       || 0;
  const latestDividend    = parseFloat(interestRow.latest_dividend) || 0;

  // ── Build per-loan repayment map ──────────────────────────────────────────

  const repMap = {};
  repaymentRows.forEach(r => {
    if (!repMap[r.loan_id]) repMap[r.loan_id] = { recovered: 0, refunded: 0 };
    if (r.type === 'recovery') repMap[r.loan_id].recovered = parseFloat(r.total) || 0;
    if (r.type === 'refund')   repMap[r.loan_id].refunded  = parseFloat(r.total) || 0;
  });

  // ── Per-loan calculations ─────────────────────────────────────────────────

  let loanDisbursed  = 0;
  let loanReceived   = 0;
  let loanRecovered  = 0;  // gross (before refunds)
  let loanRefunded   = 0;
  let totalLoanBalance = 0;

  const loanDetails = loanRows.map(loan => {
    const disbursed  = parseFloat(loan.amount_disbursed) || 0;
    const received   = parseFloat(loan.amount_received)  || 0;
    const rate       = parseFloat(loan.interest_rate)    || 0;
    const ratePercent = rate < 1 ? rate * 100 : rate;
    const totalOwed  = disbursed * (1 + ratePercent / 100);

    const rep          = repMap[loan.id] || { recovered: 0, refunded: 0 };
    const netRecovered = rep.recovered - rep.refunded;
    const loanBalance  = Math.max(0, totalOwed - netRecovered);

    loanDisbursed  += disbursed;
    loanReceived   += received;
    loanRecovered  += rep.recovered;
    loanRefunded   += rep.refunded;
    totalLoanBalance += loanBalance;

    return {
      id:              loan.id,
      status:          loan.status,
      amount_disbursed: disbursed,
      amount_received:  received,
      interest_rate:    rate,
      total_recovered:  rep.recovered,
      total_refunded:   rep.refunded,
      net_recovered:    netRecovered,
      loan_balance:     loanBalance,
    };
  });

  // ── Summary formulas ──────────────────────────────────────────────────────

  const profit         = loanReceived - loanDisbursed;
  const denominator    = Math.max(contributions - benefitsWithdrawn, 1);
  const dividend       = profit / denominator;

  //  Accrued Benefit = Contributions + Interest Allocated + Refunds − Benefits Withdrawn
  const accruedBenefit  = Math.max(0, contributions + interestAllocated + loanRefunded - benefitsWithdrawn);

  //  Net Balance = Accrued Benefit − Total Loan Balance  (can be negative)
  const netBalance      = accruedBenefit - totalLoanBalance;

  // ── Return shape ──────────────────────────────────────────────────────────

  return {
    // Contributions
    contributions,

    // Loans
    loan_disbursed:   loanDisbursed,
    loan_received:    loanReceived,
    loan_recovered:   loanRecovered,   // gross
    loan_refunded:    loanRefunded,
    loan_balance:     totalLoanBalance,

    // Benefits & interest
    benefits_withdrawn: benefitsWithdrawn,
    interest_allocated: interestAllocated,
    latest_dividend:    latestDividend || dividend,
    profit,
    dividend:           latestDividend || dividend,

    // Key outputs
    accrued_benefit: accruedBenefit,
    net_balance:     netBalance,       // same as revised_accrued

    // Per-loan breakdown (useful for detailed views)
    loans: loanDetails,
  };
}

/**
 * Compute the balance for a single loan.
 *
 * @param {object} loan   - must have amount_disbursed, interest_rate
 * @param {number} recovered - total gross recovered (from loan_repayments type=recovery)
 * @param {number} refunded  - total refunded (from loan_repayments type=refund)
 * @returns {number} loan balance (>= 0)
 */
function calcLoanBalance(loan, recovered = 0, refunded = 0) {
  const rate       = parseFloat(loan.interest_rate) || 0;
  const ratePercent = rate < 1 ? rate * 100 : rate;
  const totalOwed  = (parseFloat(loan.amount_disbursed) || 0) * (1 + ratePercent / 100);
  const netRecovered = (parseFloat(recovered) || 0) - (parseFloat(refunded) || 0);
  return Math.max(0, totalOwed - netRecovered);
}

module.exports = { getStaffFinancials, calcLoanBalance };
