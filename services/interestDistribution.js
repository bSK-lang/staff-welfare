'use strict';

/**
 * services/interestDistribution.js
 *
 * Pure, reusable interest-distribution service.
 * Called by:
 *   - POST /api/admin/distribute-interest  (manual, admin-triggered)
 *   - POST /api/cron/monthly-distribution  (automatic, Vercel cron)
 *
 * Returns a result object — never writes to res directly.
 */

const { getDb }       = require('../database/db-adapter.js');
const { usePostgres, adaptQuery } = require('../database/db-adapter.js');

// ─────────────────────────────────────────────────────────────────────────────
// Previous-month helper
// ─────────────────────────────────────────────────────────────────────────────
function previousMonth() {
  const now = new Date();
  const y   = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const m   = now.getMonth() === 0 ? 12 : now.getMonth();
  return `${y}-${String(m).padStart(2, '0')}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main function
// ─────────────────────────────────────────────────────────────────────────────

/**
 * runMonthlyInterestDistribution(period, distributedBy?)
 *
 * @param {string}  period        YYYY-MM string, e.g. '2026-08'.
 *                                Defaults to the previous calendar month.
 * @param {number|string} distributedBy  Admin user ID, or 0 / null for SYSTEM runs.
 *
 * @returns {Promise<{
 *   success: boolean,
 *   alreadyDone?: boolean,
 *   skipped?: boolean,
 *   period: string,
 *   returns_on_investment: number,
 *   total_overheads: number,
 *   net_returns: number,
 *   total_contributions: number,
 *   dividend_per_share: number,
 *   staff_count: number,
 *   allocations: Array,
 *   error?: string
 * }>}
 */
async function runMonthlyInterestDistribution(period, distributedBy = null) {
  const targetPeriod = period || previousMonth();
  const db           = getDb();

  // ── 1. Idempotency guard ───────────────────────────────────────────────────
  const existing = await db.prepare(
    'SELECT COUNT(*) AS cnt FROM interest_allocations WHERE period = ?'
  ).get(targetPeriod);

  if (parseInt(existing.cnt) > 0) {
    return {
      success:    false,
      alreadyDone: true,
      period:     targetPeriod,
      error:      `Interest for period ${targetPeriod} has already been distributed.`,
    };
  }

  // ── 2. Returns on Investment ───────────────────────────────────────────────
  // Actual cash recovered in the period minus principal disbursed in the period.
  // Uses admin-inputted month on loan_repayments and disbursement_date on loans.
  const recoveredRow = await db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS total
    FROM loan_repayments
    WHERE type = 'recovery'
      AND month = ?
  `).get(targetPeriod);

  const disbursedRow = await db.prepare(`
    SELECT COALESCE(SUM(amount_disbursed), 0) AS total
    FROM loans
    WHERE status IN ('active', 'closed')
      AND substr(disbursement_date, 1, 7) = ?
  `).get(targetPeriod);

  const totalRecovered      = parseFloat(recoveredRow.total)  || 0;
  const totalDisbursed      = parseFloat(disbursedRow.total)  || 0;
  const returnsOnInvestment = totalRecovered - totalDisbursed;

  // ── 3. All overheads recorded in the period ────────────────────────────────
  const overheadsRow = await db.prepare(
    `SELECT COALESCE(SUM(amount), 0) AS total_overheads FROM overheads WHERE month = ?`
  ).get(targetPeriod);
  const totalOverheads = parseFloat(overheadsRow.total_overheads) || 0;

  // ── 4. Net returns ─────────────────────────────────────────────────────────
  const netReturns = returnsOnInvestment - totalOverheads;

  if (netReturns <= 0) {
    return {
      success:              false,
      skipped:              true,
      period:               targetPeriod,
      returns_on_investment: returnsOnInvestment,
      total_overheads:      totalOverheads,
      net_returns:          netReturns,
      error:                `Net returns for ${targetPeriod} are ${netReturns.toFixed(2)} after deducting overheads. Nothing to distribute.`,
    };
  }

  // ── 5. Total contributions up to and including the target period ───────────
  // Uses the admin-inputted 'month' column, not created_at.
  const contribRow = await db.prepare(
    `SELECT COALESCE(SUM(amount), 0) AS total FROM monthly_contributions WHERE month <= ?`
  ).get(targetPeriod);
  const totalContributions = parseFloat(contribRow.total) || 0;

  if (totalContributions <= 0) {
    return {
      success: false,
      skipped: true,
      period:  targetPeriod,
      error:   'No contribution records found. Cannot distribute.',
    };
  }

  // ── 6. Dividend per share ──────────────────────────────────────────────────
  const dividendPerShare = netReturns / totalContributions;

  // ── 7. Active staff with individual contribution balances up to period ──────
  const staffRows = await db.prepare(`
    SELECT
      u.id            AS user_id,
      u.staff_number,
      u.email,
      p.surname,
      p.other_names,
      p.staff_school_id,
      COALESCE((
        SELECT SUM(mc.amount)
        FROM monthly_contributions mc
        WHERE mc.user_id = u.id
          AND mc.month <= ?
      ), 0) AS contribution_balance
    FROM users u
    LEFT JOIN profiles p ON p.user_id = u.id
    WHERE u.is_active = 1
      AND u.role = 'staff'
  `).all(targetPeriod);

  if (!staffRows || staffRows.length === 0) {
    return {
      success: false,
      skipped: true,
      period:  targetPeriod,
      error:   'No active staff found.',
    };
  }

  // ── 8. Calculate each staff member's share ─────────────────────────────────
  const allocations = staffRows
    .filter(s => parseFloat(s.contribution_balance) > 0)
    .map(s => {
      const balance  = parseFloat(s.contribution_balance);
      const interest = parseFloat((balance * dividendPerShare).toFixed(2));
      return {
        user_id:              s.user_id,
        staff_number:         s.staff_number,
        email:                s.email || null,
        name:                 `${s.other_names || ''} ${s.surname || ''}`.trim(),
        staff_school_id:      s.staff_school_id || null,
        contribution_balance: balance,
        interest_amount:      interest,
      };
    });

  if (allocations.length === 0) {
    return {
      success: false,
      skipped: true,
      period:  targetPeriod,
      error:   'No staff with contribution balances found.',
    };
  }

  // ── 9. Insert allocations ──────────────────────────────────────────────────
  // distributed_by: admin ID (integer) for manual runs, NULL for system runs
  // The schema allows NULL on distributed_by, so we store null for SYSTEM runs.
  const distributedByValue = distributedBy ? parseInt(distributedBy, 10) : null;

  if (!usePostgres) await db.run('BEGIN');
  try {
    for (const alloc of allocations) {
      const insertSql = usePostgres
        ? `INSERT INTO interest_allocations
             (user_id, period, contribution_balance, dividend_per_share, interest_amount, net_returns, distributed_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (user_id, period) DO NOTHING`
        : `INSERT OR IGNORE INTO interest_allocations
             (user_id, period, contribution_balance, dividend_per_share, interest_amount, net_returns, distributed_by)
           VALUES (?,?,?,?,?,?,?)`;

      const params = [
        alloc.user_id,
        targetPeriod,
        alloc.contribution_balance.toFixed(2),
        dividendPerShare.toFixed(10),
        alloc.interest_amount.toFixed(2),
        netReturns.toFixed(2),
        distributedByValue,
      ];

      if (usePostgres) {
        const q = adaptQuery(insertSql, params);
        await db.run(q.sql, q.params);
      } else {
        await db.run(insertSql, params);
      }
    }
    if (!usePostgres) await db.run('COMMIT');
  } catch (err) {
    if (!usePostgres) await db.run('ROLLBACK').catch(() => {});
    throw err;
  }

  // ── 10. Email queue intentionally skipped ────────────────────────────────
  // Interest distribution runs without queuing emails.
  const queueInserted = 0;

  return {
    success:               true,
    period:                targetPeriod,
    returns_on_investment: returnsOnInvestment,
    total_overheads:       totalOverheads,
    net_returns:           netReturns,
    total_contributions:   totalContributions,
    dividend_per_share:    dividendPerShare,
    staff_count:           allocations.length,
    queued_emails:         queueInserted,
    allocations,
  };
}

module.exports = { runMonthlyInterestDistribution, previousMonth };
