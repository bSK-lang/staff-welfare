// Script to manually initialize/migrate database
require('dotenv').config();
const { initializeDatabase } = require('../database/db-adapter');

async function main() {
  console.log('🔄 Starting database initialization...');
  console.log('Using:', process.env.DATABASE_URL ? 'PostgreSQL (Neon)' : 'SQLite');
  
  try {
    await initializeDatabase();
    console.log('✅ Database initialization complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    process.exit(1);
  }
}

main();
