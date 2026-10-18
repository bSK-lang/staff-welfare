'use strict';

/**
 * Migration: rename contribution_balance → accrued_benefit
 * in the interest_allocations table.
 *
 * Safe to run multiple times (checks column existence first).
 */

require('dotenv').config();
const { getDb, usePostgres } = require('../database/db-adapter.js');

async function run() {
  const db = getDb();

  if (!usePostgres) {
    // SQLite does not support RENAME COLUMN in older versions;
    // for dev/SQLite the schema.js already uses the new name on fresh installs.
    console.log('SQLite detected — skipping (schema.js already updated).');
    process.exit(0);
  }

  try {
    // Check whether the old column still exists
    const result = await db.get(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'interest_allocations'
        AND column_name = 'contribution_balance'
    `);

    if (!result) {
      console.log('Column already renamed or does not exist — nothing to do.');
      process.exit(0);
    }

    await db.run(`
      ALTER TABLE interest_allocations
      RENAME COLUMN contribution_balance TO accrued_benefit
    `);

    console.log('✅ Renamed contribution_balance → accrued_benefit in interest_allocations.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  }
}

run();
