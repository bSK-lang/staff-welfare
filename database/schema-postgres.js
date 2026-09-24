// PostgreSQL database schema for cloud deployment
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

let pool;

function getPool() {
  if (!pool) {
    // Parse connection string and extract sslmode
    const connectionString = process.env.DATABASE_URL;
    
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is not set');
    }
    
    console.log('🔄 Creating PostgreSQL connection pool...');
    
    pool = new Pool({
      connectionString: connectionString,
      ssl: {
        rejectUnauthorized: false
      },
      max: 10, // Reduced from 20 for serverless
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000, // Increased from 5000
      statement_timeout: 10000 // Increased from 5000
    });
    
    // Handle pool errors
    pool.on('error', (err) => {
      console.error('Unexpected pool error:', err);
    });
    
    console.log('✅ PostgreSQL pool created');
  }
  return pool;
}

// Wrapper for query with connection from pool
async function query(sql, params = []) {
  const client = await getPool().connect();
  try {
    const result = await client.query(sql, params);
    return result;
  } finally {
    client.release();
  }
}

// Get single row
async function getQuery(sql, params = []) {
  const result = await query(sql, params);
  return result.rows[0] || null;
}

// Get all rows
async function allQuery(sql, params = []) {
  const result = await query(sql, params);
  return result.rows;
}

// Execute query (for inserts, updates, deletes)
async function runQuery(sql, params = []) {
  // For PostgreSQL INSERT statements, add RETURNING id if not present
  let finalSql = sql;
  if (sql.trim().toUpperCase().startsWith('INSERT') && !sql.toUpperCase().includes('RETURNING')) {
    // Extract the table name to get the ID column
    finalSql = sql.trim() + ' RETURNING id';
  }
  
  const result = await query(finalSql, params);
  return {
    lastID: result.rows[0]?.id || null,
    changes: result.rowCount
  };
}

function getDb() {
  return {
    get: getQuery,
    all: allQuery,
    run: async (sql, params) => {
      // For PostgreSQL INSERT statements, add RETURNING id if not present
      let finalSql = sql;
      if (sql.trim().toUpperCase().startsWith('INSERT') && !sql.toUpperCase().includes('RETURNING')) {
        finalSql = sql.trim() + ' RETURNING id';
      }
      
      const result = await query(finalSql, params);
      return {
        lastID: result.rows[0]?.id || null,
        changes: result.rowCount
      };
    },
    query: query
  };
}

async function initializeDatabase() {
  console.log('🔄 Initializing PostgreSQL database...');

  try {
    // Create the connection pool first
    const pool = getPool();
    console.log('✅ PostgreSQL pool created');
    
    // In Vercel, just verify connection and return immediately
    // Don't do ANY queries - just get the pool
    if (process.env.VERCEL) {
      console.log('✅ Vercel environment: returning pool without verification');
      return getDb();
    }
    
    // Quick connection test for other environments with timeout
    console.log('🔍 Testing PostgreSQL connection...');
    const testQuery = await Promise.race([
      query('SELECT NOW() as time'),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Connection test timeout after 3s')), 3000)
      )
    ]);
    console.log('✅ PostgreSQL connection verified at', testQuery.rows[0].time);
    
    // ALWAYS skip table creation in serverless/cloud environments
    const isServerless = process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NODE_ENV === 'production';
    
    if (isServerless) {
      console.log('✅ Serverless environment detected: skipping table creation');
      return getDb();
    }
    
    // Only check/create tables in local development
    console.log('📝 Development mode: checking if tables exist...');
    
    const tableCheck = await query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'users'
      ) as exists;
    `);
    
    if (tableCheck.rows[0].exists) {
      console.log('✅ Database tables already exist');
      return getDb();
    }
    
    console.log('📝 Creating database tables (first-time setup)...');
    
    // Create tables
    await query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        staff_number VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        must_change_password INTEGER NOT NULL DEFAULT 0,
        reset_otp_hash TEXT,
        reset_otp_expires_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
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
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Add staff_school_id column if it doesn't exist (migration for existing databases)
    try {
      await query(`
        DO $$ 
        BEGIN 
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name='profiles' AND column_name='staff_school_id'
          ) THEN
            ALTER TABLE profiles ADD COLUMN staff_school_id VARCHAR(50);
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name='profiles' AND column_name='next_of_kin_contact'
          ) THEN
            ALTER TABLE profiles ADD COLUMN next_of_kin_contact VARCHAR(20);
          END IF;
          
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name='profiles' AND column_name='profile_picture'
          ) THEN
            ALTER TABLE profiles ADD COLUMN profile_picture TEXT;
          END IF;
        END $$;
      `);
      console.log('✅ Column migrations completed (staff_school_id, next_of_kin_contact, profile_picture)');
    } catch (e) {
      console.log('⚠️  Column migration warning:', e.message);
    }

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
      );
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
      );
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS loan_categories (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) NOT NULL UNIQUE
      );
    `);

    // Seed loan categories
    const catCount = await getQuery('SELECT COUNT(*) as count FROM loan_categories');
    if (parseInt(catCount.count) === 0) {
      const categories = ['Emergency', 'Long Term', 'Vehicle', 'Construction', 'Group', 'Education Support', 'Funeral Support', 'Xmas', 'Easter', 'Chairman', 'Other'];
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
        status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','closed','rejected')),
        disbursement_date DATE,
        approved_by INTEGER REFERENCES users(id),
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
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
      );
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
      );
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
      );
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
      );
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        key VARCHAR(50) PRIMARY KEY,
        value TEXT NOT NULL,
        description TEXT,
        updated_by INTEGER REFERENCES users(id),
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS interest_allocations (
        id                   SERIAL PRIMARY KEY,
        user_id              INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        period               VARCHAR(7) NOT NULL,
        contribution_balance DECIMAL(15,2) NOT NULL DEFAULT 0,
        dividend_per_share   DECIMAL(20,10) NOT NULL DEFAULT 0,
        interest_amount      DECIMAL(15,2) NOT NULL DEFAULT 0,
        net_returns          DECIMAL(15,2) NOT NULL DEFAULT 0,
        distributed_by       INTEGER REFERENCES admins(id),
        created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, period)
      );
    `);

    // Seed system settings
    const setCount = await getQuery('SELECT COUNT(*) as count FROM system_settings');
    if (parseInt(setCount.count) === 0) {
      await query(`INSERT INTO system_settings (key, value, description) VALUES ($1, $2, $3)`,
        ['default_interest_rate', '0.10', 'Default loan interest rate (decimal format, e.g., 0.10 for 10%)']);
      await query(`INSERT INTO system_settings (key, value, description) VALUES ($1, $2, $3)`,
        ['default_loan_term', '12', 'Default loan term in months']);
      await query(`INSERT INTO system_settings (key, value, description) VALUES ($1, $2, $3)`,
        ['current_financial_period', new Date().toISOString().slice(0,7), 'Current active financial period']);
    }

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
      );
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
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Migrate old admin_audit_log table if it exists with user_id
    try {
      // Check if admin_audit_log exists and has user_id column
      const tableCheck = await query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name='admin_audit_log' AND column_name='user_id'
      `);
      
      if (tableCheck.rows.length > 0) {
        console.log('🔄 Migrating old admin_audit_log table...');
        // Rename old table
        await query('ALTER TABLE admin_audit_log RENAME TO admin_audit_log_old');
        console.log('✅ Renamed old audit log table');
      }
    } catch (e) {
      console.log('⚠️  Old admin_audit_log migration check:', e.message);
    }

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
      );
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS landing_page_content (
        id SERIAL PRIMARY KEY,
        section VARCHAR(100) NOT NULL UNIQUE,
        content TEXT NOT NULL,
        updated_by INTEGER REFERENCES users(id),
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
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
      );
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
        reviewed_by INTEGER,  -- Admin ID from admins table (not users)
        reviewed_at TIMESTAMP,
        rejection_reason TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create indexes for better performance
    await query('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)');
    await query('CREATE INDEX IF NOT EXISTS idx_users_staff_number ON users(staff_number)');
    await query('CREATE INDEX IF NOT EXISTS idx_admins_username ON admins(username)');
    await query('CREATE INDEX IF NOT EXISTS idx_admins_email ON admins(email)');
    await query('CREATE INDEX IF NOT EXISTS idx_loans_user_id ON loans(user_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_loans_status ON loans(status)');
    await query('CREATE INDEX IF NOT EXISTS idx_monthly_contributions_user_id ON monthly_contributions(user_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_admin_audit_log_admin_id ON admin_audit_log(admin_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_admin_audit_log_login_time ON admin_audit_log(login_time DESC)');
    await query('CREATE INDEX IF NOT EXISTS idx_membership_applications_email ON membership_applications(email)');
    await query('CREATE INDEX IF NOT EXISTS idx_membership_applications_employee_id ON membership_applications(employee_id)');
    await query('CREATE INDEX IF NOT EXISTS idx_membership_applications_status ON membership_applications(status)');
    await query('CREATE INDEX IF NOT EXISTS idx_membership_applications_reference ON membership_applications(reference_number)');

    // Add OTP fields to users table if they don't exist (migration)
    try {
      await query(`
        ALTER TABLE users 
        ADD COLUMN IF NOT EXISTS reset_otp_hash TEXT,
        ADD COLUMN IF NOT EXISTS reset_otp_expires_at TIMESTAMP
      `);
      console.log('✅ OTP fields added to users table');
    } catch (e) {
      // Columns might already exist, that's okay
      console.log('ℹ️  OTP columns migration:', e.message);
    }

    // Seed default admin
    const adminExists = await getQuery("SELECT id FROM admins WHERE username = 'admin' LIMIT 1");
    if (!adminExists) {
      const hash = bcrypt.hashSync('Admin@1234', 12);
      await query(`
        INSERT INTO admins (username, email, password, full_name)
        VALUES ($1, $2, $3, $4)
      `, ['admin', 'admin@welfare.org', hash, 'System Administrator']);

      console.log('✅ Default admin created: admin / Admin@1234');
    }

    // Seed default landing page content
    const landingCount = await getQuery('SELECT COUNT(*) as count FROM landing_page_content');
    if (parseInt(landingCount.count) === 0) {
      const defaultContent = [
        { section: 'hero_title', content: 'Welcome to RMU Staff Welfare Fund' },
        { section: 'hero_subtitle', content: 'Supporting our staff through financial assistance, loans, and benefits' },
        { section: 'about_title', content: 'About Us' },
        { section: 'about_content', content: 'The RMU Staff Welfare Fund is dedicated to supporting the financial well-being of our staff members. We provide accessible loans, manage monthly contributions, and ensure transparent benefit distributions.' },
        { section: 'feature_1_title', content: 'Monthly Contributions' },
        { section: 'feature_1_desc', content: 'Easy tracking of monthly contributions with full transparency' },
        { section: 'feature_2_title', content: 'Flexible Loans' },
        { section: 'feature_2_desc', content: 'Access various loan categories including emergency, long-term, and vehicle loans' },
        { section: 'feature_3_title', content: 'Benefit Withdrawals' },
        { section: 'feature_3_desc', content: 'Withdraw your accrued benefits anytime with simple online processing' },
        { section: 'cta_title', content: 'Ready to Get Started?' },
        { section: 'cta_button', content: 'Access Portal' },
        { section: 'contact_email', content: 'welfare@rmu.edu' },
        { section: 'contact_phone', content: '+1 (555) 123-4567' }
      ];
      
      for (const item of defaultContent) {
        await query('INSERT INTO landing_page_content (section, content) VALUES ($1, $2)', 
          [item.section, item.content]);
      }
      console.log('✅ Default landing page content created');
    }

    console.log('✅ PostgreSQL database initialized successfully');
    return getDb();
  } catch (error) {
    console.error('❌ Database initialization error:', error);
    throw error;
  }
}

module.exports = { getDb, initializeDatabase, query, getQuery, allQuery, runQuery };
