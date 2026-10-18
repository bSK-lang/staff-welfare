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
  // Projected interest on ALL active/closed loans disbursed up to the end of
  // the target month. Since loans will be fully repaid, the full interest is
  // treated as earned and distributable.
  const loansRow = await db.prepare(`
    SELECT
      COALESCE(SUM(amount_received), 0)  AS total_received,
      COALESCE(SUM(amount_disbursed), 0) AS total_disbursed
    FROM loans
    WHERE status IN ('active', 'closed')
      AND ${usePostgres ? "TO_CHAR(disbursement_date::date, 'YYYY-MM')" : 'substr(disbursement_date, 1, 7)'} <= ?
  `).get(targetPeriod);

  const totalReceived       = parseFloat(loansRow.total_received)  || 0;
  const totalDisbursed      = parseFloat(loansRow.total_disbursed) || 0;
  const returnsOnInvestment = totalReceived - totalDisbursed;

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

  // ── 5. Total accrued benefits across all staff ────────────────────────────
  // Accrued benefit = contributions - benefits withdrawn (all-time per staff)
  // This is the correct base for proportional distribution.
  const staffRows = await db.prepare(`
    SELECT
      u.id            AS user_id,
      u.staff_number,
      u.email,
      p.surname,
      p.other_names,
      p.staff_school_id,
      COALESCE((SELECT SUM(amount) FROM monthly_contributions WHERE user_id = u.id), 0) AS total_contributions,
      COALESCE((SELECT SUM(amount) FROM benefits_withdrawn      WHERE user_id = u.id), 0) AS total_benefits_withdrawn
    FROM users u
    LEFT JOIN profiles p ON p.user_id = u.id
    WHERE u.is_active = 1
      AND u.role = 'staff'
  `).all();

  if (!staffRows || staffRows.length === 0) {
    return {
      success: false,
      skipped: true,
      period:  targetPeriod,
      error:   'No active staff found.',
    };
  }

  // Compute accrued benefit per staff (floor at 0)
  const staffWithAccrued = staffRows.map(s => ({
    ...s,
    contribution_balance: Math.max(0, parseFloat(s.total_contributions) - parseFloat(s.total_benefits_withdrawn)),
  }));

  const totalContributions = staffWithAccrued.reduce((sum, s) => sum + s.contribution_balance, 0);

  if (totalContributions <= 0) {
    return {
      success: false,
      skipped: true,
      period:  targetPeriod,
      error:   'No accrued benefit balances found. Cannot distribute.',
    };
  }

  // ── 6. Dividend per share ──────────────────────────────────────────────────
  const dividendPerShare = netReturns / totalContributions;

  // ── 7. Calculate each staff member's share ─────────────────────────────────
  const allocations = staffWithAccrued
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
