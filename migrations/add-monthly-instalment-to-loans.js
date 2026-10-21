'use strict';
// Migration: add monthly_instalment column to loans table and back-fill existing rows.
// Usage: node migrations/add-monthly-instalment-to-loans.js

require('dotenv').config();

const { getDb, usePostgres } = require('../database/db-adapter.js');

async function run() {
  const db = getDb();

  // ── 1. Add the column ───────────────────────────────────────────────────────
  if (usePostgres) {
    // PostgreSQL supports IF NOT EXISTS on ALTER TABLE
    await db.run(
      'ALTER TABLE loans ADD COLUMN IF NOT EXISTS monthly_instalment DECIMAL(15,2) DEFAULT NULL',
      []
    );
    console.log('✅ Column monthly_instalment ensured on loans (PostgreSQL)');
  } else {
    // SQLite does NOT support IF NOT EXISTS on ALTER TABLE — catch duplicate-column error
    try {
      await db.run(
        'ALTER TABLE loans ADD COLUMN monthly_instalment REAL DEFAULT NULL',
        []
      );
      console.log('✅ Column monthly_instalment added to loans (SQLite)');
    } catch (err) {
      if (/duplicate column/i.test(err.message)) {
        console.log('ℹ️  Column monthly_instalment already exists — skipping ADD COLUMN');
      } else {
        throw err;
      }
    }
  }

  // ── 2. Back-fill existing rows ──────────────────────────────────────────────
  // Fetch rows that need back-filling:
  //   - monthly_instalment IS NULL
  //   - status IN ('active', 'closed', 'approved')
  //   - amount_disbursed IS NOT NULL
  //   - loan_term_months > 0
  const rows = await db.all(
    `SELECT id, amount_disbursed, interest_rate, loan_term_months
     FROM loans
     WHERE monthly_instalment IS NULL
       AND status IN ('active', 'closed', 'approved')
       AND amount_disbursed IS NOT NULL
       AND loan_term_months > 0`,
    []
  );

  if (rows.length === 0) {
    console.log('ℹ️  No rows to back-fill');
  } else {
    console.log(`📝 Back-filling ${rows.length} loan row(s)…`);
    let updated = 0;

    for (const row of rows) {
      const principal = parseFloat(row.amount_disbursed);
      let rate = parseFloat(row.interest_rate) || 0;

      // Legacy rows stored rate as a decimal fraction (e.g. 0.15 = 15%)
      if (rate > 0 && rate < 1) {
        rate = rate * 100;
      }

      const totalRepay = principal * (1 + rate / 100);
      const monthly    = Math.ceil(totalRepay / row.loan_term_months);

      await db.run(
        'UPDATE loans SET monthly_instalment = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [monthly, row.id]
      );
      updated++;
    }

    console.log(`✅ Back-filled ${updated} loan row(s)`);
  }
}

run()
  .then(() => {
    console.log('✅ Migration complete');
    process.exit(0);
  })
  .catch(err => {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  });
