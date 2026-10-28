/**
 * Migration: Add admin_roles table and role_id column to admins
 *
 * - admin_roles: stores named roles with a JSON permissions array
 * - admins.role_id: nullable FK to admin_roles (NULL = super admin, full access)
 *
 * Safe to run multiple times (IF NOT EXISTS / ADD COLUMN IF NOT EXISTS).
 */
require('dotenv').config();
const { getDb } = require('../database/db-adapter.js');

async function run() {
  const db = getDb();
  console.log('🔄 Migration: Adding admin_roles table and role_id to admins\n');

  try {
    // 1. Create admin_roles table
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS admin_roles (
        id          SERIAL PRIMARY KEY,
        name        VARCHAR(100) NOT NULL UNIQUE,
        permissions JSONB        NOT NULL DEFAULT '[]',
        created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `).run();
    console.log('✅ admin_roles table ready');

    // 2. Add role_id column to admins (nullable — NULL means super admin)
    try {
      await db.prepare(`
        ALTER TABLE admins ADD COLUMN IF NOT EXISTS role_id INTEGER REFERENCES admin_roles(id) ON DELETE SET NULL
      `).run();
      console.log('✅ admins.role_id column ready');
    } catch (e) {
      // SQLite fallback (dev) — IF NOT EXISTS not supported on ALTER COLUMN
      if (!e.message.includes('duplicate column')) throw e;
      console.log('ℹ️  admins.role_id already exists (SQLite)');
    }

    console.log('\n✅ Migration complete. Existing admins retain full access (role_id = NULL).');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  }
}

run().finally(() => process.exit(0));
