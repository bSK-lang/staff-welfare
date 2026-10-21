/**
 * Migration: Remove spurious monthly_contributions rows created by loan refunds
 *
 * Previously, recording a loan refund also inserted a row into monthly_contributions
 * with notes like 'Loan refund credit (loan #<id>)'.
 * This was incorrect — refunds should only affect accrued benefit, not contributions.
 * This script removes those rows.
 */

require('dotenv').config();
const { getDb } = require('../database/db-adapter.js');

async function removeRefundContributionCredits() {
  console.log('🔄 Migration: Removing spurious loan refund rows from monthly_contributions');
  console.log('============================================================================\n');

  const db = getDb();

  try {
    // First, preview what will be deleted
    const rows = await db.prepare(
      "SELECT id, user_id, amount, month, notes FROM monthly_contributions WHERE notes LIKE 'Loan refund credit%'"
    ).all();

    if (rows.length === 0) {
      console.log('✅ No spurious refund rows found — nothing to delete.');
      return;
    }

    console.log(`Found ${rows.length} row(s) to remove:\n`);
    rows.forEach(r => {
      console.log(`  ID: ${r.id} | user_id: ${r.user_id} | amount: ${r.amount} | month: ${r.month} | notes: ${r.notes}`);
    });

    console.log('\nDeleting...');
    await db.prepare(
      "DELETE FROM monthly_contributions WHERE notes LIKE 'Loan refund credit%'"
    ).run();

    console.log(`\n✅ Done. Removed ${rows.length} row(s).`);
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  }
}

removeRefundContributionCredits();
