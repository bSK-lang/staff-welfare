// Database schema using sqlite3 with promises
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

// Use /tmp directory on Vercel (serverless), otherwise use local directory
const isVercel = process.env.VERCEL || process.env.NOW_REGION;
const DB_PATH = isVercel 
  ? '/tmp/welfare.db'
  : path.join(__dirname, 'welfare.db');

let db;

// Promisify database operations
function runAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function getAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function allAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function execAsync(sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function getDb() {
  if (!db) {
    db = new sqlite3.Database(DB_PATH);
  }
  // Return wrapped db with promise methods
  return {
    run: runAsync,
    get: getAsync,
    all: allAsync,
    exec: execAsync,
    prepare: (sql) => db.prepare(sql) // For compatibility
  };
}

async function initializeDatabase() {
  db = new sqlite3.Database(DB_PATH);
  
  await execAsync('PRAGMA foreign_keys = ON');

  // Create all tables
  await execAsync(`
    CREATE TABLE IF NOT EXISTS users (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_number TEXT UNIQUE NOT NULL,
      email       TEXT UNIQUE NOT NULL,
      password    TEXT NOT NULL,
      role        TEXT NOT NULL DEFAULT 'staff' CHECK(role IN ('staff','admin')),
      is_active   INTEGER NOT NULL DEFAULT 1,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      reset_otp_hash TEXT,
      reset_otp_expires_at TEXT,
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_at TEXT,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id       INTEGER NOT NULL UNIQUE,
      first_name    TEXT NOT NULL,
      surname       TEXT NOT NULL,
      other_names   TEXT,
      phone         TEXT,
      account_number TEXT,
      staff_school_id TEXT,
      next_of_kin   TEXT,
      next_of_kin_contact TEXT,
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS beneficiaries (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id       INTEGER NOT NULL,
      full_name     TEXT NOT NULL,
      relationship  TEXT,
      phone         TEXT,
      share_percent REAL NOT NULL DEFAULT 0,
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS monthly_contributions (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL,
      amount      REAL NOT NULL,
      month       TEXT NOT NULL,
      notes       TEXT,
      recorded_by INTEGER,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS loan_categories (
      id    INTEGER PRIMARY KEY AUTOINCREMENT,
      name  TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS loans (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id           INTEGER NOT NULL,
      category_id       INTEGER NOT NULL,
      amount_disbursed  REAL NOT NULL,
      interest_rate     REAL NOT NULL DEFAULT 0,
      loan_term_months  INTEGER NOT NULL DEFAULT 12,
      amount_received   REAL NOT NULL,
      amount_recovered  REAL NOT NULL DEFAULT 0,
      amount_refunded   REAL NOT NULL DEFAULT 0,
      monthly_instalment REAL DEFAULT NULL,
      status            TEXT NOT NULL DEFAULT 'pending',
      disbursement_date TEXT,
      approved_by       INTEGER,
      notes             TEXT,
      created_at        TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS loan_repayments (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_id     INTEGER NOT NULL,
      user_id     INTEGER NOT NULL,
      amount      REAL NOT NULL,
      type        TEXT NOT NULL DEFAULT 'recovery',
      month       TEXT NOT NULL,
      recorded_by INTEGER,
      notes       TEXT,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS benefits_withdrawn (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL,
      amount      REAL NOT NULL,
      month       TEXT NOT NULL,
      notes       TEXT,
      recorded_by INTEGER,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS benefit_requests (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL,
      amount      REAL NOT NULL,
      reason      TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'pending',
      admin_notes TEXT,
      reviewed_by INTEGER,
      reviewed_at TEXT,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS overheads (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL,
      scope       TEXT NOT NULL DEFAULT 'individual',
      type        TEXT NOT NULL,
      amount      REAL NOT NULL,
      month       TEXT NOT NULL,
      description TEXT,
      recorded_by INTEGER,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key         TEXT PRIMARY KEY,
      value       TEXT NOT NULL,
      description TEXT,
      updated_by  INTEGER,
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS interest_allocations (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id             INTEGER NOT NULL,
      period              TEXT NOT NULL,
      accrued_benefit      REAL NOT NULL DEFAULT 0,
      dividend_per_share  REAL NOT NULL DEFAULT 0,
      interest_amount     REAL NOT NULL DEFAULT 0,
      net_returns         REAL NOT NULL DEFAULT 0,
      distributed_by      INTEGER,
      created_at          TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, period)
    );

    CREATE TABLE IF NOT EXISTS email_queue (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_id     INTEGER NOT NULL,
      email        TEXT NOT NULL,
      name         TEXT NOT NULL,
      amount       REAL NOT NULL,
      period_month TEXT NOT NULL,
      status       TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','SENT','FAILED')),
      error_msg    TEXT,
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      sent_at      TEXT
    );

    CREATE TABLE IF NOT EXISTS accrued_benefits (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id         INTEGER NOT NULL,
      period          TEXT NOT NULL,
      accrued_benefit REAL NOT NULL DEFAULT 0,
      interest_earned REAL NOT NULL DEFAULT 0,
      profit_share    REAL NOT NULL DEFAULT 0,
      created_at      TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, period)
    );

    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id         INTEGER NOT NULL,
      action          TEXT NOT NULL,
      login_time      TEXT NOT NULL DEFAULT (datetime('now')),
      logout_time     TEXT,
      ip_address      TEXT,
      user_agent      TEXT,
      session_token   TEXT
    );

    CREATE TABLE IF NOT EXISTS membership_applications (
      id                    INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_number      TEXT UNIQUE NOT NULL,
      status                TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
      full_name             TEXT NOT NULL,
      date_of_birth         TEXT NOT NULL,
      gender                TEXT NOT NULL,
      phone                 TEXT NOT NULL,
      email                 TEXT NOT NULL,
      nok_name              TEXT NOT NULL,
      nok_phone             TEXT NOT NULL,
      nok_relationship      TEXT NOT NULL,
      employee_id           TEXT NOT NULL,
      department            TEXT NOT NULL,
      job_title             TEXT NOT NULL,
      employment_type       TEXT NOT NULL,
      employment_date       TEXT NOT NULL,
      supervisor_name       TEXT,
      supervisor_email      TEXT,
      monthly_contribution  REAL NOT NULL,
      deduction_start_month TEXT NOT NULL,
      passport_photo        TEXT,
      reviewed_by           INTEGER,  -- Admin ID from admins table (not users)
      reviewed_at           TEXT,
      rejection_reason      TEXT,
      created_at            TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at            TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS landing_page_content (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      section     TEXT NOT NULL UNIQUE,
      content     TEXT NOT NULL,
      updated_by  INTEGER,
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name       TEXT NOT NULL,
      email           TEXT NOT NULL,
      phone           TEXT,
      subject         TEXT NOT NULL,
      message         TEXT NOT NULL,
      status          TEXT DEFAULT 'unread',
      admin_notes     TEXT,
      created_at      TEXT DEFAULT (datetime('now')),
      updated_at      TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admins (
      id                    INTEGER PRIMARY KEY AUTOINCREMENT,
      username              TEXT UNIQUE NOT NULL,
      email                 TEXT UNIQUE NOT NULL,
      password              TEXT NOT NULL,
      full_name             TEXT NOT NULL,
      linked_staff_id       INTEGER REFERENCES users(id) ON DELETE SET NULL,
      is_active             INTEGER NOT NULL DEFAULT 1,
      must_change_password  INTEGER NOT NULL DEFAULT 0,
      mfa_secret            TEXT,
      mfa_enabled           INTEGER NOT NULL DEFAULT 0,
      created_at            TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at            TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Seed loan categories
  const catCount = await getAsync('SELECT COUNT(*) as count FROM loan_categories');
  if (catCount.count === 0) {
    const categories = ['Emergency', 'Long Term', 'Vehicle', 'Construction', 'Group', 'Education Support', 'Funeral Support', 'Birthday Support', 'Staff Canteen Support', 'Educational Support', 'Xmas', 'Easter', 'Chairman', 'Other'];
    for (const cat of categories) {
      await runAsync('INSERT INTO loan_categories (name) VALUES (?)', [cat]);
    }
  }

  // Seed system settings
  const setCount = await getAsync('SELECT COUNT(*) as count FROM system_settings');
  if (setCount.count === 0) {
    await runAsync(`INSERT INTO system_settings (key, value, description) VALUES (?, ?, ?)`,
      ['default_interest_rate', '10', 'Default loan interest rate (percentage format, e.g., 10 for 10%)']);
    await runAsync(`INSERT INTO system_settings (key, value, description) VALUES (?, ?, ?)`,
      ['default_loan_term', '12', 'Default loan term in months']);
    await runAsync(`INSERT INTO system_settings (key, value, description) VALUES (?, ?, ?)`,
      ['current_financial_period', new Date().toISOString().slice(0,7), 'Current active financial period']);
  }

  // Seed default admin in admins table
  const adminInAdminsTable = await getAsync("SELECT id FROM admins WHERE username = 'admin' LIMIT 1");
  if (!adminInAdminsTable) {
    const hash = bcrypt.hashSync('Admin@1234', 12);
    await runAsync(`
      INSERT INTO admins (username, email, password, full_name)
      VALUES (?, ?, ?, ?)
    `, ['admin', 'admin@welfare.org', hash, 'System Administrator']);

    console.log('✅ Default admin created in admins table: admin / Admin@1234');
  }

  // Seed default admin in users table (legacy support)
  const adminExists = await getAsync("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  if (!adminExists) {
    const hash = bcrypt.hashSync('Admin@1234', 12);
    const adminUser = await runAsync(`
      INSERT INTO users (staff_number, email, password, role)
      VALUES (?, ?, ?, ?)
    `, ['ADMIN001', 'admin@welfare.org', hash, 'admin']);

    await runAsync(`
      INSERT INTO profiles (user_id, first_name, surname)
      VALUES (?, ?, ?)
    `, [adminUser.lastID, 'System', 'Administrator']);

    console.log('✅ Default admin created in users table: admin@welfare.org / Admin@1234');
  }
  
  // Seed default landing page content
  const landingCount = await getAsync('SELECT COUNT(*) as count FROM landing_page_content');
  if (landingCount.count === 0) {
    const defaultContent = [
      {
        section: 'hero_title',
        content: 'Welcome to RMU Staff Welfare Fund'
      },
      {
        section: 'hero_subtitle',
        content: 'Supporting our staff through financial assistance, loans, and benefits'
      },
      {
        section: 'about_title',
        content: 'About Us'
      },
      {
        section: 'about_content',
        content: 'The RMU Staff Welfare Fund is dedicated to supporting the financial well-being of our staff members. We provide accessible loans, manage monthly contributions, and ensure transparent benefit distributions.'
      },
      {
        section: 'feature_1_title',
        content: 'Monthly Contributions'
      },
      {
        section: 'feature_1_desc',
        content: 'Easy tracking of monthly contributions with full transparency'
      },
      {
        section: 'feature_2_title',
        content: 'Flexible Loans'
      },
      {
        section: 'feature_2_desc',
        content: 'Access various loan categories including emergency, long-term, and vehicle loans'
      },
      {
        section: 'feature_3_title',
        content: 'Benefit Withdrawals'
      },
      {
        section: 'feature_3_desc',
        content: 'Withdraw your accrued benefits anytime with simple online processing'
      },
      {
        section: 'cta_title',
        content: 'Ready to Get Started?'
      },
      {
        section: 'cta_button',
        content: 'Access Portal'
      },
      {
        section: 'contact_email',
        content: 'welfare@rmu.edu'
      },
      {
        section: 'contact_phone',
        content: '+1 (555) 123-4567'
      }
    ];
    
    for (const item of defaultContent) {
      await runAsync(
        'INSERT INTO landing_page_content (section, content) VALUES (?, ?)',
        [item.section, item.content]
      );
    }
    console.log('✅ Default landing page content created');
  }
  
  // Migration: Add profile_picture column to profiles table
  try {
    const tableInfo = await allAsync("PRAGMA table_info(profiles)");
    const hasProfilePicture = tableInfo.some(col => col.name === 'profile_picture');
    
    if (!hasProfilePicture) {
      await runAsync('ALTER TABLE profiles ADD COLUMN profile_picture TEXT');
      console.log('✅ Added profile_picture column to profiles table');
    }
  } catch (err) {
    console.error('Migration error:', err);
  }

  // Migration: Update membership_applications table structure
  try {
    const appTableInfo = await allAsync("PRAGMA table_info(membership_applications)");
    
    if (appTableInfo.length > 0) {
      // Check if table has old structure (nationality, ghana_card_no, etc.)
      const hasOldStructure = appTableInfo.some(col => col.name === 'nationality');
      const hasNewStructure = appTableInfo.some(col => col.name === 'deduction_start_month');
      
      if (hasOldStructure || !hasNewStructure) {
        console.log('⚙️  Migrating membership_applications table...');
        
        // Rename old table
        await runAsync('ALTER TABLE membership_applications RENAME TO membership_applications_old');
        
        // Create new table with correct structure
        await execAsync(`
          CREATE TABLE membership_applications (
            id                    INTEGER PRIMARY KEY AUTOINCREMENT,
            reference_number      TEXT UNIQUE NOT NULL,
            status                TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
            full_name             TEXT NOT NULL,
            date_of_birth         TEXT NOT NULL,
            gender                TEXT NOT NULL,
            phone                 TEXT NOT NULL,
            email                 TEXT NOT NULL,
            nok_name              TEXT NOT NULL,
            nok_phone             TEXT NOT NULL,
            nok_relationship      TEXT NOT NULL,
            employee_id           TEXT NOT NULL,
            department            TEXT NOT NULL,
            job_title             TEXT NOT NULL,
            employment_type       TEXT NOT NULL,
            employment_date       TEXT NOT NULL,
            supervisor_name       TEXT NOT NULL,
            supervisor_email      TEXT NOT NULL,
            monthly_contribution  REAL NOT NULL,
            deduction_start_month TEXT NOT NULL,
            passport_photo        TEXT,
            reviewed_by           INTEGER,
            reviewed_at           TEXT,
            rejection_reason      TEXT,
            created_at            TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at            TEXT NOT NULL DEFAULT (datetime('now'))
          )
        `);
        
        // Copy data from old table if it exists and has compatible columns
        try {
          await runAsync(`
            INSERT INTO membership_applications (
              reference_number, status, full_name, date_of_birth, gender,
              phone, email, nok_name, nok_phone, nok_relationship,
              employee_id, department, job_title, employment_type, employment_date,
              supervisor_name, supervisor_email, monthly_contribution,
              deduction_start_month, passport_photo, reviewed_by, reviewed_at,
              rejection_reason, created_at, updated_at
            )
            SELECT 
              reference_number, status, full_name, date_of_birth, gender,
              phone, email, nok_name, nok_phone, nok_relationship,
              employee_id, department, job_title, employment_type, employment_date,
              supervisor_name, supervisor_email, monthly_contribution,
              '2024-01', passport_photo, reviewed_by, reviewed_at,
              rejection_reason, created_at, updated_at
            FROM membership_applications_old
          `);
          console.log('✅ Migrated existing application data');
        } catch (copyErr) {
          console.log('ℹ️  No existing data to migrate or incompatible schema');
        }
        
        // Drop old table
        await runAsync('DROP TABLE IF EXISTS membership_applications_old');
        console.log('✅ membership_applications table migration complete');
      }
    }
  } catch (err) {
    console.error('Migration error for membership_applications:', err);
  }

  console.log('✅ Database initialized successfully');
  return getDb();
}

module.exports = { getDb, initializeDatabase };
