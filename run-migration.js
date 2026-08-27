/**
 * Migration Runner
 * Run this script to apply database migrations
 * Usage: node run-migration.js migrations/fix-reviewed-by-constraint.sql
 */

require('dotenv').config();
const { getDb, usePostgres } = require('./database/db-adapter.js');
const fs = require('fs');
const path = require('path');

async function runMigration(migrationFile) {
  if (!usePostgres) {
    console.log('⚠️  This migration is only needed for PostgreSQL.');
    console.log('✅ SQLite does not enforce foreign key constraints by default.');
    console.log('   No action needed.');
    return;
  }

  try {
    console.log('🔄 Running migration:', migrationFile);
    
    const sqlPath = path.join(__dirname, migrationFile);
    
    if (!fs.existsSync(sqlPath)) {
      throw new Error(`Migration file not found: ${sqlPath}`);
    }
    
    const sql = fs.readFileSync(sqlPath, 'utf8');
    const db = getDb();
    
    // Split by semicolon and run each statement
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--'));
    
    for (const statement of statements) {
      console.log('  Executing:', statement.substring(0, 60) + '...');
      await db.run(statement);
    }
    
    console.log('✅ Migration completed successfully!');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error(error);
    process.exit(1);
  }
}

// Get migration file from command line argument
const migrationFile = process.argv[2];

if (!migrationFile) {
  console.error('Usage: node run-migration.js <migration-file>');
  console.error('Example: node run-migration.js migrations/fix-reviewed-by-constraint.sql');
  process.exit(1);
}

runMigration(migrationFile);
