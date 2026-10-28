// PostgreSQL database layer — uses @neondatabase/serverless (HTTP transport)
// This is the correct driver for Vercel serverless + Neon:
//   - HTTP-based: no persistent TCP connections to leak between invocations
//   - Pool-free: each query is an independent HTTPS request — safe on serverless
//   - Connection string reused via module-level singleton (warm instance reuse)
'use strict';

const { neon } = require('@neondatabase/serverless');
const bcrypt   = require('bcryptjs');

// ── Singleton ─────────────────────────────────────────────────────────────────
// `neon()` creates a tagged-template / function client.  It is cheap to create
// but we still cache it at module scope so a warm Vercel instance reuses the
// same object (avoids re-parsing the connection string on every request).
let _sql = null;

function getSql() {
  if (!_sql) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is not set');
    }
    // neon() returns a function that executes SQL over HTTPS — no TCP pool needed
    _sql = neon(connectionString);
  }
  return _sql;
}

// ── Core query helper ─────────────────────────────────────────────────────────
// Mirrors the old pg Pool interface so the rest of the codebase is unchanged.
// `neon` accepts (string, params[]) and returns rows[] directly.
async function query(sql, params = []) {
  const sql_fn = getSql();
  const rows   = await sql_fn(sql, params);
  // neon returns an array of row objects directly (not a pg Result wrapper)
  return { rows, rowCount: rows.length };
}

// ── Convenience wrappers ──────────────────────────────────────────────────────

async function getQuery(sql, params = []) {
  const result = await query(sql, params);
  return result.rows[0] || null;
}

async function allQuery(sql, params = []) {
  const result = await query(sql, params);
  return result.rows;
}

async function runQuery(sql, params = []) {
  let finalSql = sql;
  if (sql.trim().toUpperCase().startsWith('INSERT') && !sql.toUpperCase().includes('RETURNING')) {
    finalSql = sql.trim() + ' RETURNING id';
  }
  const result = await query(finalSql, params);
  return {
    lastID:   result.rows[0]?.id || null,
    changes:  result.rowCount
  };
}

// ── getDb — unified interface consumed by db-adapter.js ──────────────────────
function getDb() {
  return {
    get: getQuery,
    all: allQuery,

    async run(sql, params) {
      let finalSql = sql;
      if (sql.trim().toUpperCase().startsWith('INSERT') && !sql.toUpperCase().includes('RETURNING')) {
        finalSql = sql.trim() + ' RETURNING id';
      }
      const result = await query(finalSql, params);
      return {
        lastID:  result.rows[0]?.id || null,
        changes: result.rowCount
      };
    },

    query,

    // prepare() shim — keeps db-adapter.js and all route files unchanged
    prepare(sql) {
      return {
        get:  async (...params) => getQuery(sql, params),
        all:  async (...params) => allQuery(sql, params),
        run:  async (...params) => {
          let finalSql = sql;
          if (sql.trim().toUpperCase().startsWith('INSERT') && !sql.toUpperCase().includes('RETURNING')) {
            finalSql = sql.trim() + ' RETURNING id';
          }
          const result = await query(finalSql, params);
          return {
            lastInsertRowid: result.rows[0]?.id || null,
            changes:         result.rowCount
          };
        }
      };
    }
  };
}

// ── initializeDatabase ────────────────────────────────────────────────────────
// On Vercel production: skips table creation (tables already exist in Neon).
// In local dev (no DATABASE_URL set): this file is never loaded — SQLite is used.
async function initializeDatabase() {
  console.log('🔄 Initialising Neon/PostgreSQL database (serverless driver)...');

  try {
    // Quick connectivity check
    const check = await query('SELECT NOW() AS time');
    console.log('✅ Neon connection verified at', check.rows[0].time);

    // Skip DDL in production — tables are managed via migration scripts
    const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL;
    if (isProduction) {
      console.log('✅ Production environment: skipping DDL, tables already exist in Neon');
      return getDb();
    }

    // ── Development / first-time setup ───────────────────────────────────────
    console.log('📝 Development mode: checking if tables exist...');
    const tableCheck = await query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'users'
      ) AS exists
    `);

    if (tableCheck.rows[0].exists) {
      console.log('✅ Database tables already exist');
      return getDb();
    }

    console.log('📝 Creating database tables (first-time setup)...');

    await query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        staff_number VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'staff',
        is_active INTEGER NOT NULL DEFAULT 1,
        must_change_password INTEGER NOT NULL DEFAULT 0,
        reset_otp_hash TEXT,
        reset_otp_expires_at TIMESTAMP,
        failed_login_attempts INTEGER NOT NULL DEFAULT 0,
        locked_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS profiles (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        first_name VARCHAR(100) NOT NULL,
        surname VARCHAR(100) NOT NULL,
        other_names VARCHAR(100),
        phone VARCHAR(20),
        account_number VARCHAR(50),
        staff_school_id VARCHAR(50),
        next_of_kin TEXT,
        next_of_kin_contact VARCHAR(20),
        profile_picture TEXT,
        monthly_contribution DECIMAL(15,2),
        deduction_start_month VARCHAR(7),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS admins (
        id SERIAL PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password TEXT NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        linked_staff_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        must_change_password INTEGER NOT NULL DEFAULT 0,
        mfa_secret TEXT,
        mfa_enabled INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS beneficiaries (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        full_name VARCHAR(255) NOT NULL,
        relationship VARCHAR(50),
        phone VARCHAR(20),
        share_percent DECIMAL(5,2) NOT NULL DEFAULT 0 CHECK(share_percent >= 0 AND share_percent <= 100),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS monthly_contributions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        amount DECIMAL(15,2) NOT NULL CHECK(amount > 0),
        month VARCHAR(7) NOT NULL,
        notes TEXT,
        recorded_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS loan_categories (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) NOT NULL UNIQUE
      )
    `);

    const catCount = await getQuery('SELECT COUNT(*) AS count FROM loan_categories');
    if (parseInt(catCount.count) === 0) {
      const categories = ['Emergency','Long Term','Vehicle','Construction','Group','Education Support','Funeral Support','Birthday Support','Staff Canteen Support','Educational Support','Xmas','Easter','Chairman','Other'];
      for (const cat of categories) {
        await query('INSERT INTO loan_categories (name) VALUES ($1)', [cat]);
      }
    }

    await query(`
      CREATE TABLE IF NOT EXISTS loans (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        category_id INTEGER NOT NULL REFERENCES loan_categories(id),
        amount_disbursed DECIMAL(15,2) NOT NULL CHECK(amount_disbursed > 0),
        interest_rate DECIMAL(5,2) NOT NULL DEFAULT 0 CHECK(interest_rate >= 0),
        loan_term_months INTEGER NOT NULL DEFAULT 12,
        amount_received DECIMAL(15,2) NOT NULL,
        amount_recovered DECIMAL(15,2) NOT NULL DEFAULT 0,
        amount_refunded DECIMAL(15,2) NOT NULL DEFAULT 0,
        monthly_instalment DECIMAL(15,2) DEFAULT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','closed','rejected')),
        disbursement_date DATE,
        approved_by INTEGER REFERENCES users(id),
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS loan_repayments (
        id SERIAL PRIMARY KEY,
        loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id),
        amount DECIMAL(15,2) NOT NULL CHECK(amount > 0),
        type VARCHAR(20) NOT NULL DEFAULT 'recovery' CHECK(type IN ('recovery','refund')),
        month VARCHAR(7) NOT NULL,
        recorded_by INTEGER REFERENCES users(id),
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS benefits_withdrawn (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        amount DECIMAL(15,2) NOT NULL CHECK(amount > 0),
        month VARCHAR(7) NOT NULL,
        notes TEXT,
        recorded_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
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
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS overheads (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        scope VARCHAR(20) NOT NULL DEFAULT 'individual' CHECK(scope IN ('individual','group')),
        type VARCHAR(20) NOT NULL CHECK(type IN ('purchases','donations','loss')),
        amount DECIMAL(15,2) NOT NULL CHECK(amount > 0),
        month VARCHAR(7) NOT NULL,
        description TEXT,
        recorded_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        key VARCHAR(50) PRIMARY KEY,
        value TEXT NOT NULL,
        description TEXT,
        updated_by INTEGER REFERENCES users(id),
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS interest_allocations (
        id                   SERIAL PRIMARY KEY,
        user_id              INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        period               VARCHAR(7) NOT NULL,
        accrued_benefit      DECIMAL(15,2) NOT NULL DEFAULT 0,
        dividend_per_share   DECIMAL(20,10) NOT NULL DEFAULT 0,
        interest_amount      DECIMAL(15,2) NOT NULL DEFAULT 0,
        net_returns          DECIMAL(15,2) NOT NULL DEFAULT 0,
        distributed_by       INTEGER REFERENCES admins(id),
        created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, period)
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS email_queue (
        id           SERIAL PRIMARY KEY,
        staff_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        email        VARCHAR(255) NOT NULL,
        name         VARCHAR(255) NOT NULL,
        amount       DECIMAL(15,2) NOT NULL,
        period_month VARCHAR(7) NOT NULL,
        status       VARCHAR(10) NOT NULL DEFAULT 'PENDING'
                       CHECK(status IN ('PENDING','SENT','FAILED')),
        error_msg    TEXT,
        created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        sent_at      TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS accrued_benefits (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        period VARCHAR(7) NOT NULL,
        accrued_benefit DECIMAL(15,2) NOT NULL DEFAULT 0,
        interest_earned DECIMAL(15,2) NOT NULL DEFAULT 0,
        profit_share DECIMAL(15,2) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, period)
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS admin_audit_log (
        id SERIAL PRIMARY KEY,
        admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
        action VARCHAR(20) NOT NULL,
        login_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        logout_time TIMESTAMP,
        ip_address VARCHAR(50),
        user_agent TEXT,
        session_token VARCHAR(50)
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS landing_page_content (
        id SERIAL PRIMARY KEY,
        section VARCHAR(100) NOT NULL UNIQUE,
        content TEXT NOT NULL,
        updated_by INTEGER REFERENCES users(id),
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS contact_messages (
        id SERIAL PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(20),
        subject VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        status VARCHAR(20) DEFAULT 'unread' CHECK(status IN ('unread','read','replied','archived')),
        admin_notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS membership_applications (
        id SERIAL PRIMARY KEY,
        reference_number VARCHAR(50) UNIQUE NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
        full_name VARCHAR(255) NOT NULL,
        date_of_birth DATE NOT NULL,
        gender VARCHAR(50),
        phone VARCHAR(20) NOT NULL,
        email VARCHAR(255) NOT NULL,
        nok_name VARCHAR(255) NOT NULL,
        nok_phone VARCHAR(20) NOT NULL,
        nok_relationship VARCHAR(50) NOT NULL,
        employee_id VARCHAR(50) NOT NULL UNIQUE,
        department VARCHAR(100) NOT NULL,
        job_title VARCHAR(100) NOT NULL,
        employment_type VARCHAR(50) NOT NULL,
        employment_date DATE NOT NULL,
        supervisor_name VARCHAR(255),
        supervisor_email VARCHAR(255),
        monthly_contribution DECIMAL(15,2) NOT NULL,
        deduction_start_month VARCHAR(7) NOT NULL,
        passport_photo TEXT,
        reviewed_by INTEGER,
        reviewed_at TIMESTAMP,
        rejection_reason TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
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
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS contribution_upload_batch_errors (
        id           SERIAL PRIMARY KEY,
        batch_id     INTEGER REFERENCES contribution_upload_batches(id) ON DELETE CASCADE,
        row_number   INTEGER,
        welfare_id   TEXT,
        amount_input TEXT,
        error_reason TEXT
      )
    `);

    await query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'monthly_contributions'
            AND column_name = 'upload_batch_id'
        ) THEN
          ALTER TABLE monthly_contributions
            ADD COLUMN upload_batch_id INTEGER REFERENCES contribution_upload_batches(id);
        END IF;
      END $$;
    `);

    // Indexes
    await query('CREATE INDEX IF NOT EXISTS idx_users_email              ON users(email)');
    await query('CREATE INDEX IF NOT EXISTS idx_users_staff_number       ON users(staff_number)');
    await query('CREATE INDEX IF NOT EXISTS idx_admins_username          ON admins(username)');
    await query('CREATE INDEX IF NOT EXISTS idx_admins_email             ON admins(email)');
    await query('CREATE INDEX IF NOT EXISTS idx_loans_user_id            ON loans(user_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_loans_status             ON loans(status)');
    await query('CREATE INDEX IF NOT EXISTS idx_mc_user_id               ON monthly_contributions(user_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_audit_admin_id           ON admin_audit_log(admin_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_audit_login_time         ON admin_audit_log(login_time DESC)');
    await query('CREATE INDEX IF NOT EXISTS idx_apps_email               ON membership_applications(email)');
    await query('CREATE INDEX IF NOT EXISTS idx_apps_employee_id         ON membership_applications(employee_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_apps_status              ON membership_applications(status)');
    await query('CREATE INDEX IF NOT EXISTS idx_apps_reference           ON membership_applications(reference_number)');

    // Seed admin
    const adminExists = await getQuery("SELECT id FROM admins WHERE username = 'admin' LIMIT 1");
    if (!adminExists) {
      const hash = bcrypt.hashSync('Admin@1234', 12);
      await query(
        'INSERT INTO admins (username, email, password, full_name) VALUES ($1,$2,$3,$4)',
        ['admin', 'admin@welfare.org', hash, 'System Administrator']
      );
      console.log('✅ Default admin created: admin / Admin@1234');
    }

    // Seed system settings
    const setCount = await getQuery('SELECT COUNT(*) AS count FROM system_settings');
    if (parseInt(setCount.count) === 0) {
      await query('INSERT INTO system_settings (key, value, description) VALUES ($1,$2,$3)',
        ['default_interest_rate', '10', 'Default loan interest rate (whole number, e.g. 10 for 10%)']);
      await query('INSERT INTO system_settings (key, value, description) VALUES ($1,$2,$3)',
        ['default_loan_term', '12', 'Default loan term in months']);
      await query('INSERT INTO system_settings (key, value, description) VALUES ($1,$2,$3)',
        ['current_financial_period', new Date().toISOString().slice(0, 7), 'Current active financial period']);
    }

    console.log('✅ PostgreSQL database initialised successfully');
    return getDb();

  } catch (error) {
    console.error('❌ Database initialisation error:', error);
    throw error;
  }
}

module.exports = { getDb, initializeDatabase, query, getQuery, allQuery, runQuery, getSql };
