'use strict';

/**
 * routes/cron.js
 *
 * Two Vercel Cron endpoints:
 *
 *  1. POST /api/cron/monthly-distribution   — runs at 00:00 on the 1st
 *     Calculates interest for the previous month, writes interest_allocations,
 *     and populates email_queue with one PENDING row per staff member.
 *     Does NOT send any emails.
 *
 *  2. POST /api/cron/send-email-batch       — runs every day at 08:00
 *     Reads up to 100 PENDING rows from email_queue (ordered by created_at ASC),
 *     sends each email via Resend, marks each row SENT or FAILED.
 *     Strictly never sends more than 100 emails per run.
 *
 * Security: every endpoint verifies Authorization: Bearer <CRON_SECRET>.
 */

const express = require('express');
const router  = express.Router();

const { runMonthlyInterestDistribution }     = require('../services/interestDistribution.js');
const { sendInterestAllocationNotification } = require('../services/emailService.js');
const { getDb }                              = require('../database/db-adapter.js');
const { usePostgres, adaptQuery }            = require('../database/db-adapter.js');

const BATCH_SIZE = 100; // Resend free-tier safe limit per day

// ── Shared secret middleware ──────────────────────────────────────────────────
function verifyCronSecret(req, res, next) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error('[CRON] CRON_SECRET not configured — refusing request');
    return res.status(503).json({ error: 'Cron endpoint not configured' });
  }

  const authHeader = req.headers['authorization'] || '';
  const provided   = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;

  if (provided !== secret) {
    console.error('[CRON] Unauthorized cron request — invalid secret');
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Monthly distribution — 1st of every month at 00:00
// ─────────────────────────────────────────────────────────────────────────────
router.post('/monthly-distribution', verifyCronSecret, async (req, res) => {
  const startedAt = new Date().toISOString();
  console.log(`[CRON] Monthly distribution triggered at ${startedAt}`);

  try {
    // Run for the previous calendar month; distributed_by = null (SYSTEM)
    const result = await runMonthlyInterestDistribution(null, null);

    if (result.alreadyDone) {
      console.log(`[CRON] Already distributed for ${result.period} — skipping`);
      return res.status(200).json({
        ok:      true,
        skipped: true,
        reason:  'already_done',
        period:  result.period,
        message: result.error,
      });
    }

    if (result.skipped) {
      console.log(`[CRON] Distribution skipped for ${result.period}: ${result.error}`);
      return res.status(200).json({
        ok:      true,
        skipped: true,
        reason:  'no_returns',
        period:  result.period,
        message: result.error,
      });
    }

    console.log(
      `[CRON] Distribution complete — period=${result.period} ` +
      `staff=${result.staff_count} queued_emails=${result.queued_emails}`
    );

    return res.status(200).json({
      ok:                    true,
      period:                result.period,
      net_returns:           result.net_returns,
      total_overheads:       result.total_overheads,
      returns_on_investment: result.returns_on_investment,
      dividend_per_share:    result.dividend_per_share,
      staff_count:           result.staff_count,
      queued_emails:         result.queued_emails,
      started_at:            startedAt,
      completed_at:          new Date().toISOString(),
    });

  } catch (err) {
    console.error('[CRON] Monthly distribution error:', err);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Daily email batch — every day at 08:00
// ─────────────────────────────────────────────────────────────────────────────
router.post('/send-email-batch', verifyCronSecret, async (req, res) => {
  const startedAt = new Date().toISOString();
  console.log(`[CRON] Email batch triggered at ${startedAt}`);

  const db = getDb();
  const results = { sent: 0, failed: 0, total: 0 };

  try {
    // ── Fetch up to BATCH_SIZE pending rows ───────────────────────────────────
    const pending = await db.prepare(`
      SELECT id, staff_id, email, name, amount, period_month
      FROM   email_queue
      WHERE  status = 'PENDING'
      ORDER  BY created_at ASC
      LIMIT  ${BATCH_SIZE}
    `).all();

    results.total = pending.length;
    console.log(`[CRON] Found ${pending.length} PENDING email(s) to process`);

    if (pending.length === 0) {
      return res.status(200).json({
        ok:      true,
        message: 'No pending emails',
        results,
      });
    }

    // ── Process each row independently ───────────────────────────────────────
    for (const row of pending) {
      // Format period_month for the email body: '2026-08' → 'August 2026'
      const [y, m]   = row.period_month.split('-');
      const monthName = new Date(parseInt(y), parseInt(m) - 1, 1)
        .toLocaleString('en-US', { month: 'long', year: 'numeric' });

      try {
        await sendInterestAllocationNotification(
          row.email,
          row.name,
          row.period_month,
          row.amount,
          0,              // contribution_balance not needed for this simpler email
          0               // dividendPerShare not needed
        );

        // Mark SENT
        const sentSql = usePostgres
          ? `UPDATE email_queue SET status='SENT', sent_at=CURRENT_TIMESTAMP WHERE id=$1`
          : `UPDATE email_queue SET status='SENT', sent_at=CURRENT_TIMESTAMP WHERE id=?`;

        const sentQuery = adaptQuery(sentSql, [row.id]);
        await db.run(sentQuery.sql, sentQuery.params);

        results.sent++;
        console.log(`[CRON EMAIL] ✓ Sent to ${row.email} (queue id=${row.id})`);

      } catch (emailErr) {
        // Mark FAILED — log error, do not block the rest of the batch
        const failSql = usePostgres
          ? `UPDATE email_queue SET status='FAILED', error_msg=$1, sent_at=CURRENT_TIMESTAMP WHERE id=$2`
          : `UPDATE email_queue SET status='FAILED', error_msg=?, sent_at=CURRENT_TIMESTAMP WHERE id=?`;

        const errMsg   = emailErr.message?.substring(0, 500) || 'Unknown error';
        const failQuery = adaptQuery(failSql, [errMsg, row.id]);
        await db.run(failQuery.sql, failQuery.params).catch(() => {});

        results.failed++;
        console.error(`[CRON EMAIL] ✗ Failed for ${row.email} (queue id=${row.id}): ${errMsg}`);
      }
    }

    console.log(
      `[CRON] Batch complete — sent=${results.sent} failed=${results.failed} total=${results.total}`
    );

    return res.status(200).json({
      ok:          true,
      results,
      started_at:  startedAt,
      completed_at: new Date().toISOString(),
    });

  } catch (err) {
    console.error('[CRON] Email batch error:', err);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
