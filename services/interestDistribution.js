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
  // Sum of (amount_received - amount_disbursed) for all loans disbursed on or
  // before the last day of the target month.
  const loansRow = await db.prepare(`
    SELECT
      COALESCE(SUM(amount_received), 0)  AS total_received,
      COALESCE(SUM(amount_disbursed), 0) AS total_disbursed
    FROM loans
    WHERE status IN ('active', 'closed')
      AND disbursement_date <= ?
  `).get(`${targetPeriod}-28`);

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

  // ── 5. Total contributions across all staff ────────────────────────────────
  const contribRow = await db.prepare(
    `SELECT COALESCE(SUM(amount), 0) AS total FROM monthly_contributions`
  ).get();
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

  // ── 7. Active staff with individual contribution balances ──────────────────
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
      ), 0) AS contribution_balance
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

  // ── 10. Populate email_queue (one row per staff, status=PENDING) ───────────
  // We insert into email_queue here so the cron batch processor can send
  // 100 emails/day across multiple days without re-running the calculation.
  let queueInserted = 0;
  for (const alloc of allocations) {
    if (!alloc.email) continue;  // skip staff with no email on file
    try {
      const qSql = usePostgres
        ? `INSERT INTO email_queue (staff_id, email, name, amount, period_month, status)
           VALUES ($1,$2,$3,$4,$5,'PENDING')
           ON CONFLICT DO NOTHING`
        : `INSERT OR IGNORE INTO email_queue (staff_id, email, name, amount, period_month, status)
           VALUES (?,?,?,?,?,'PENDING')`;

      const qParams = [
        alloc.user_id,
        alloc.email,
        alloc.name || alloc.staff_number,
        alloc.interest_amount,
        targetPeriod,
      ];

      if (usePostgres) {
        const q = adaptQuery(qSql, qParams);
        await db.run(q.sql, q.params);
      } else {
        await db.run(qSql, qParams);
      }
      queueInserted++;
    } catch (qErr) {
      // Non-fatal — log and continue
      console.error(`[DIST] Failed to queue email for ${alloc.staff_number}:`, qErr.message);
    }
  }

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
