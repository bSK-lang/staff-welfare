/**
 * Migration: make overheads.user_id nullable.
 * Overheads are org-level records, not tied to individual staff.
 * Run with: node migrations/overheads-remove-user-id-constraint.js
 */
require('dotenv').config();
const { neon } = require('@neondatabase/serverless');

async function migrate() {
  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL is not set in .env');
    process.exit(1);
  }

  const sql = neon(process.env.DATABASE_URL);
  console.log('Connected to PostgreSQL. Running migration...\n');

  await sql('ALTER TABLE overheads ALTER COLUMN user_id DROP NOT NULL');
  console.log('[OK] overheads.user_id is now nullable');

  console.log('\nMigration complete.');
}

migrate().catch(err => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
