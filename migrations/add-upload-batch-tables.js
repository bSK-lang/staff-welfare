/**
 * Migration: add contribution_upload_batches and contribution_upload_batch_errors tables,
 * and add upload_batch_id column to monthly_contributions.
 *
 * Safe to run multiple times — all statements are IF NOT EXISTS.
 * Run with: node migrations/add-upload-batch-tables.js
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

  // 1. contribution_upload_batches
  await sql`
    CREATE TABLE IF NOT EXISTS contribution_upload_batches (
      id                     SERIAL PRIMARY KEY,
      uploaded_by            INTEGER REFERENCES users(id),
      uploaded_at            TIMESTAMPTZ DEFAULT NOW(),
      filename               TEXT,
      total_rows             INTEGER DEFAULT 0,
      successful_rows        INTEGER DEFAULT 0,
      failed_rows            INTEGER DEFAULT 0,
      total_amount_allocated NUMERIC(12,2) DEFAULT 0
    )
  `;
  console.log('[OK] contribution_upload_batches table ensured');

  // 2. contribution_upload_batch_errors
  await sql`
    CREATE TABLE IF NOT EXISTS contribution_upload_batch_errors (
      id           SERIAL PRIMARY KEY,
      batch_id     INTEGER REFERENCES contribution_upload_batches(id) ON DELETE CASCADE,
      row_number   INTEGER,
      welfare_id   TEXT,
      amount_input TEXT,
      error_reason TEXT
    )
  `;
  console.log('[OK] contribution_upload_batch_errors table ensured');

  // 3. Add upload_batch_id column to monthly_contributions if not already present
  await sql`
    DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'monthly_contributions'
          AND column_name = 'upload_batch_id'
      ) THEN
        ALTER TABLE monthly_contributions
          ADD COLUMN upload_batch_id INTEGER REFERENCES contribution_upload_batches(id);
        RAISE NOTICE 'Added upload_batch_id column to monthly_contributions';
      ELSE
        RAISE NOTICE 'upload_batch_id column already exists — skipping';
      END IF;
    END $$;
  `;
  console.log('[OK] monthly_contributions.upload_batch_id column ensured');

  console.log('\nMigration complete. The contribution Excel upload should now work.');
}

migrate().catch(err => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
