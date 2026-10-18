const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db-adapter.js');
const { authenticateToken, requireAdmin } = require('../middleware/auth.js');

// All migration endpoints require admin authentication — DDL mutations must never be public
router.use(authenticateToken, requireAdmin);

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

// POST /api/migrations/add-benefit-requests - Create benefit_requests table
router.post('/add-benefit-requests', async (req, res) => {
  const db = getDb();

  try {
    console.log('🔄 Creating benefit_requests table if not exists...');

    await db.run(`
      CREATE TABLE IF NOT EXISTS benefit_requests (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        amount DECIMAL(15,2) NOT NULL CHECK(amount > 0),
        reason TEXT NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
        admin_notes TEXT,
        reviewed_by INTEGER REFERENCES users(id),
        reviewed_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `, []);

    console.log('✅ benefit_requests table ready');
    res.json({ message: 'benefit_requests table created successfully' });
  } catch (err) {
    console.error('❌ Migration error:', err);
    res.status(500).json({ error: 'Migration failed', details: err.message });
  }
});


// POST /api/migrations/add-interest-allocations - Create interest_allocations table
router.post('/add-interest-allocations', async (req, res) => {
  const db = getDb();
  try {
    await db.run(`
      CREATE TABLE IF NOT EXISTS interest_allocations (
        id                   SERIAL PRIMARY KEY,
        user_id              INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        period               VARCHAR(7) NOT NULL,
        accrued_benefit      DECIMAL(15,2) NOT NULL DEFAULT 0,
        dividend_per_share   DECIMAL(20,10) NOT NULL DEFAULT 0,
        interest_amount      DECIMAL(15,2) NOT NULL DEFAULT 0,
        net_returns          DECIMAL(15,2) NOT NULL DEFAULT 0,
        distributed_by       INTEGER,
        created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, period)
      )
    `);
    console.log('interest_allocations table ready');
    res.json({ message: 'interest_allocations table created successfully' });
  } catch (err) {
    console.error('Migration error:', err);
    res.status(500).json({ error: 'Migration failed', details: err.message });
  }
});

// POST /api/migrations/add-mfa-columns — Add MFA columns to admins table
router.post('/add-mfa-columns', async (req, res) => {
  const db = getDb();
  try {
    // PostgreSQL: ADD COLUMN IF NOT EXISTS is supported
    // SQLite: ALTER TABLE ADD COLUMN silently succeeds even if column exists in some versions
    // We guard with a try/catch per column
    const columns = [
      { name: 'mfa_secret',  def: 'TEXT' },
      { name: 'mfa_enabled', def: 'INTEGER NOT NULL DEFAULT 0' },
    ];

    const results = [];
    for (const col of columns) {
      try {
        await db.run(
          `ALTER TABLE admins ADD COLUMN ${col.name} ${col.def}`
        );
        results.push(`${col.name}: added`);
      } catch (colErr) {
        // Column already exists — not an error
        results.push(`${col.name}: already exists`);
      }
    }

    res.json({ message: 'MFA columns migration complete', results });
  } catch (err) {
    console.error('MFA migration error:', err);
    res.status(500).json({ error: 'Migration failed', details: err.message });
  }
});

module.exports = router;

// POST /api/migrations/add-login-lockout-columns — Add failed_login_attempts and locked_at to users
router.post('/add-login-lockout-columns', async (req, res) => {
  const db = getDb();
  try {
    const columns = [
      { name: 'failed_login_attempts', def: 'INTEGER NOT NULL DEFAULT 0' },
      { name: 'locked_at',             def: 'TIMESTAMP' },
    ];
    const results = [];
    for (const col of columns) {
      try {
        await db.run(`ALTER TABLE users ADD COLUMN ${col.name} ${col.def}`);
        results.push(`${col.name}: added`);
      } catch {
        results.push(`${col.name}: already exists`);
      }
    }
    console.log('✅ Login lockout columns migration complete:', results);
    res.json({ message: 'Login lockout columns migration complete', results });
  } catch (err) {
    console.error('❌ Login lockout migration error:', err);
    res.status(500).json({ error: 'Migration failed', details: err.message });
  }
});

// POST /api/migrations/add-loan-categories — Insert new loan categories if they don't exist
router.post('/add-loan-categories', async (req, res) => {
  const db = getDb();
  try {
    const newCategories = ['Birthday Support', 'Staff Canteen Support', 'Educational Support'];
    const results = [];

    for (const name of newCategories) {
      const existing = await db.get(
        'SELECT id FROM loan_categories WHERE LOWER(name) = LOWER($1)', [name]
      );
      if (existing) {
        results.push(`"${name}": already exists`);
      } else {
        await db.run('INSERT INTO loan_categories (name) VALUES ($1)', [name]);
        results.push(`"${name}": added`);
      }
    }

    console.log('✅ Loan categories migration complete:', results);
    res.json({ message: 'Loan categories migration complete', results });
  } catch (err) {
    console.error('❌ Loan categories migration error:', err);
    res.status(500).json({ error: 'Migration failed', details: err.message });
  }
});

// POST /api/migrations/add-email-queue — Create email_queue table
router.post('/add-email-queue', async (req, res) => {
  const db = getDb();
  try {
    await db.run(`
      CREATE TABLE IF NOT EXISTS email_queue (
        id           SERIAL PRIMARY KEY,
        staff_id     INTEGER NOT NULL,
        email        VARCHAR(255) NOT NULL,
        name         VARCHAR(255) NOT NULL,
        amount       DECIMAL(15,2) NOT NULL,
        period_month VARCHAR(7) NOT NULL,
        status       VARCHAR(10) NOT NULL DEFAULT 'PENDING',
        error_msg    TEXT,
        created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        sent_at      TIMESTAMP
      )
    `);
    res.json({ message: 'email_queue table created successfully' });
  } catch (err) {
    console.error('Migration error:', err);
    res.status(500).json({ error: 'Migration failed', details: err.message });
  }
});

// POST /api/migrations/clear-interest-test-data — Delete all interest_allocations and email_queue records
router.post('/clear-interest-test-data', async (req, res) => {
  const db = getDb();
  try {
    const { period } = req.body; // optional — if provided, only delete that period

    let allocDeleted, queueDeleted;

    if (period) {
      const r1 = await db.run('DELETE FROM interest_allocations WHERE period = ?', [period]);
      const r2 = await db.run('DELETE FROM email_queue WHERE period_month = ?', [period]);
      allocDeleted = r1.changes;
      queueDeleted = r2.changes;
    } else {
      const r1 = await db.run('DELETE FROM interest_allocations', []);
      const r2 = await db.run('DELETE FROM email_queue', []);
      allocDeleted = r1.changes;
      queueDeleted = r2.changes;
    }

    res.json({
      message: period
        ? `Cleared test data for period ${period}`
        : 'Cleared ALL interest_allocations and email_queue records',
      interest_allocations_deleted: allocDeleted,
      email_queue_deleted:          queueDeleted,
    });
  } catch (err) {
    console.error('Clear test data error:', err);
    res.status(500).json({ error: 'Failed to clear test data', details: err.message });
  }
});
