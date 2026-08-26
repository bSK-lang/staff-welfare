const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db-adapter.js');

// POST /api/migrations/add-otp-columns - Add OTP columns to users table
router.post('/add-otp-columns', async (req, res) => {
  const db = getDb();
  
  try {
    console.log('🔄 Adding OTP columns to users table...');
    
    // Check if columns already exist (PostgreSQL)
    const checkQuery = `
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'users' 
        AND column_name IN ('reset_otp_hash', 'reset_otp_expires_at')
    `;
    
    const existingColumns = await db.all(checkQuery, []);
    
    if (existingColumns.length === 2) {
      return res.json({ 
        message: 'OTP columns already exist',
        columns: existingColumns.map(c => c.column_name)
      });
    }
    
    // Add columns if they don't exist
    if (!existingColumns.find(c => c.column_name === 'reset_otp_hash')) {
      await db.run('ALTER TABLE users ADD COLUMN reset_otp_hash TEXT', []);
      console.log('✅ Added reset_otp_hash column');
    }
    
    if (!existingColumns.find(c => c.column_name === 'reset_otp_expires_at')) {
      await db.run('ALTER TABLE users ADD COLUMN reset_otp_expires_at TIMESTAMP', []);
      console.log('✅ Added reset_otp_expires_at column');
    }
    
    res.json({ 
      message: 'OTP columns added successfully',
      added: ['reset_otp_hash', 'reset_otp_expires_at']
    });
  } catch (err) {
    console.error('❌ Migration error:', err);
    res.status(500).json({ 
      error: 'Migration failed',
      details: err.message
    });
  }
});

module.exports = router;
