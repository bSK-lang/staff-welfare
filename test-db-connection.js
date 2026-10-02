// Test database connection
require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 30000, // 30 seconds
});

async function testConnection() {
  console.log('🔄 Testing database connection...');
  console.log('📡 Connecting to:', process.env.DATABASE_URL.replace(/:[^:@]+@/, ':****@'));
  
  try {
    const client = await pool.connect();
    console.log('✅ Database connected!');
    
    const result = await client.query('SELECT NOW()');
    console.log('✅ Query successful:', result.rows[0]);
    
    client.release();
    await pool.end();
    console.log('✅ Connection test complete');
    process.exit(0);
  } catch (error) {
    console.error('❌ Connection failed:', error.message);
    process.exit(1);
  }
}

testConnection();
