'use strict';

/**
 * routes/cron.js
 *
 * Vercel Cron endpoint for automated monthly interest distribution.
 *
 * Vercel calls: POST /api/cron/monthly-distribution
 * at 00:00 on the 1st of every month (schedule: "0 0 1 * *").
 *
 * Security: Vercel attaches a shared secret in the Authorization header.
 * We verify it against the CRON_SECRET environment variable so only
 * Vercel (or an authorised scheduler) can trigger this endpoint.
 */

const express  = require('express');
const router   = express.Router();
const { runMonthlyInterestDistribution } = require('../services/interestDistribution.js');
const { sendInterestAllocationNotification } = require('../services/emailService.js');

// ── Secret verification middleware ────────────────────────────────────────────
function verifyCronSecret(req, res, next) {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    // If no secret is configured, reject all calls to be safe
    console.error('[CRON] CRON_SECRET is not configured — refusing request');
    return res.status(503).json({ error: 'Cron endpoint not configured' });
  }

  // Vercel sends: Authorization: Bearer <CRON_SECRET>
  const authHeader = req.headers['authorization'] || '';
  const provided   = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : authHeader;

  if (provided !== secret) {
    console.error('[CRON] Unauthorized cron request — invalid secret');
    return res.status(401).json({ error: 'Unauthorized' });
  }

  next();
}

// ── POST /api/cron/monthly-distribution ──────────────────────────────────────
router.post('/monthly-distribution', verifyCronSecret, async (req, res) => {
  const startedAt = new Date().toISOString();
  console.log(`[CRON] Monthly distribution triggered at ${startedAt}`);

  try {
    // Run distribution for the previous month (no admin ID — system run)
    const result = await runMonthlyInterestDistribution(null, null);

    // ── Already done or skipped — not an error ────────────────────────────
    if (result.alreadyDone) {
      console.log(`[CRON] Already distributed for ${result.period} — skipping`);
      return res.status(200).json({
        ok:      true,
        skipped: true,
        period:  result.period,
        message: result.error,
      });
    }

    if (result.skipped) {
      console.log(`[CRON] Distribution skipped for ${result.period}: ${result.error}`);
      return res.status(200).json({
        ok:      true,
        skipped: true,
        period:  result.period,
        message: result.error,
      });
    }

    // ── Distribution succeeded — send email notifications ─────────────────
    console.log(
      `[CRON] Distributed ${result.period}: ` +
      `net_returns=${result.net_returns}, staff=${result.staff_count}`
    );

    const emailResults = { sent: 0, failed: 0, noEmail: 0 };

    for (const alloc of result.allocations) {
      if (!alloc.email) {
        emailResults.noEmail++;
        continue;
      }

      try {
        await sendInterestAllocationNotification(
          alloc.email,
          alloc.name || alloc.staff_number,
          result.period,
          alloc.interest_amount,
          alloc.contribution_balance,
          result.dividend_per_share
        );
        emailResults.sent++;
      } catch (emailErr) {
        // Non-fatal — log and continue with remaining staff
        console.error(
          `[CRON] Failed to email ${alloc.staff_number} (${alloc.email}):`,
          emailErr.message
        );
        emailResults.failed++;
      }
    }

    console.log(
      `[CRON] Emails: sent=${emailResults.sent} ` +
      `failed=${emailResults.failed} noEmail=${emailResults.noEmail}`
    );

    return res.status(200).json({
      ok:                    true,
      period:                result.period,
      net_returns:           result.net_returns,
      total_overheads:       result.total_overheads,
      returns_on_investment: result.returns_on_investment,
      dividend_per_share:    result.dividend_per_share,
      staff_count:           result.staff_count,
      emails:                emailResults,
      started_at:            startedAt,
      completed_at:          new Date().toISOString(),
    });

  } catch (err) {
    console.error('[CRON] Monthly distribution error:', err);
    return res.status(500).json({
      ok:    false,
      error: err.message,
    });
  }
});

module.exports = router;
