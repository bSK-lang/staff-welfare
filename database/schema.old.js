// Database schema definitions and initialization
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'welfare.db');

let db;
let SQL;

async function initDB() {
  if (!SQL) {
    SQL = await initSqlJs();
  }
  
  if (!db) {
    try {
      const buffer = fs.readFileSync(DB_PATH);
      db = new SQL.Database(buffer);
    } catch (err) {
      db = new SQL.Database();
    }
  }
  return db;
}

function getDb() {
  if (!db) {
    throw new Error('Database not initialized. Call initializeDatabase() first.');
  }
  return db;
}

function saveDb() {
  if (db) {
    const data = db.export();
    fs.writeFileSync(DB_PATH, data);
  }
}

// Wrapper for db.prepare().run() that saves after execution
function runQuery(sql, params = []) {
  const result = db.run(sql, params);
  saveDb();
  return { lastInsertRowid: result.lastInsertRowid, changes: result.changes };
}

// Wrapper for db.prepare().get()
function getQuery(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const result = stmt.step() ? stmt.getAsObject() : null;
  stmt.free();
  return result;
}

// Wrapper for db.prepare().all()
function allQuery(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

// Wrapper for db.exec()
function execQuery(sql) {
  db.run(sql);
  saveDb();
}

async function initializeDatabase() {
  await initDB();

  // ── Users (Staff + Admin) ──────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS users (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_number TEXT UNIQUE NOT NULL,
      email       TEXT UNIQUE NOT NULL,
      password    TEXT NOT NULL,
      role        TEXT NOT NULL DEFAULT 'staff' CHECK(role IN ('staff','admin')),
      is_active   INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ── Staff Profiles ─────────────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS profiles (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id       INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      first_name    TEXT NOT NULL,
      surname       TEXT NOT NULL,
      other_names   TEXT,
      phone         TEXT,
      account_number TEXT,
      next_of_kin   TEXT,
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ── Beneficiaries ──────────────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS beneficiaries (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      full_name     TEXT NOT NULL,
      relationship  TEXT,
      phone         TEXT,
      share_percent REAL NOT NULL DEFAULT 0 CHECK(share_percent >= 0 AND share_percent <= 100),
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ── Monthly Contributions ──────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS monthly_contributions (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount      REAL NOT NULL CHECK(amount > 0),
      month       TEXT NOT NULL,
      notes       TEXT,
      recorded_by INTEGER REFERENCES users(id),
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ── Loan Categories ────────────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS loan_categories (
      id    INTEGER PRIMARY KEY AUTOINCREMENT,
      name  TEXT NOT NULL UNIQUE
    );
  `);
  
  const catCheck = getQuery('SELECT COUNT(*) as count FROM loan_categories');
  if (catCheck.count === 0) {
    const categories = ['Emergency', 'Long Term', 'Vehicle', 'Construction', 'Group', 'Xmas', 'Easter', 'Chairman', 'Other'];
    categories.forEach(cat => {
      runQuery('INSERT INTO loan_categories (name) VALUES (?)', [cat]);
    });
  }

  // ── Loans ──────────────────────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS loans (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id       INTEGER NOT NULL REFERENCES loan_categories(id),
      amount_disbursed  REAL NOT NULL CHECK(amount_disbursed > 0),
      interest_rate     REAL NOT NULL DEFAULT 0 CHECK(interest_rate >= 0),
      loan_term_months  INTEGER NOT NULL DEFAULT 12,
      amount_received   REAL NOT NULL,
      amount_recovered  REAL NOT NULL DEFAULT 0,
      amount_refunded   REAL NOT NULL DEFAULT 0,
      status            TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','closed','rejected')),
      disbursement_date TEXT,
      approved_by       INTEGER REFERENCES users(id),
      notes             TEXT,
      created_at        TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ── Loan Repayments ────────────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS loan_repayments (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_id     INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
      user_id     INTEGER NOT NULL REFERENCES users(id),
      amount      REAL NOT NULL CHECK(amount > 0),
      type        TEXT NOT NULL DEFAULT 'recovery' CHECK(type IN ('recovery','refund')),
      month       TEXT NOT NULL,
      recorded_by INTEGER REFERENCES users(id),
      notes       TEXT,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ── Benefits Withdrawn ─────────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS benefits_withdrawn (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount      REAL NOT NULL CHECK(amount > 0),
      month       TEXT NOT NULL,
      notes       TEXT,
      recorded_by INTEGER REFERENCES users(id),
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ── Overheads ──────────────────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS overheads (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scope       TEXT NOT NULL DEFAULT 'individual' CHECK(scope IN ('individual','group')),
      type        TEXT NOT NULL CHECK(type IN ('purchases','donations','loss')),
      amount      REAL NOT NULL CHECK(amount > 0),
      month       TEXT NOT NULL,
      description TEXT,
      recorded_by INTEGER REFERENCES users(id),
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // ── System Settings ────────────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS system_settings (
      key         TEXT PRIMARY KEY,
      value       TEXT NOT NULL,
      description TEXT,
      updated_by  INTEGER REFERENCES users(id),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  
  const settingsCheck = getQuery('SELECT COUNT(*) as count FROM system_settings');
  if (settingsCheck.count === 0) {
    runQuery(`INSERT INTO system_settings (key, value, description) VALUES (?, ?, ?)`,
      ['default_interest_rate', '10', 'Default loan interest rate (%)']);
    runQuery(`INSERT INTO system_settings (key, value, description) VALUES (?, ?, ?)`,
      ['default_loan_term', '12', 'Default loan term in months']);
    runQuery(`INSERT INTO system_settings (key, value, description) VALUES (?, ?, ?)`,
      ['current_financial_period', new Date().toISOString().slice(0,7), 'Current active financial period']);
  }

  // ── Accrued Benefits Ledger ────────────────────────────────────────────────
  execQuery(`
    CREATE TABLE IF NOT EXISTS accrued_benefits (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      period          TEXT NOT NULL,
      accrued_benefit REAL NOT NULL DEFAULT 0,
      interest_earned REAL NOT NULL DEFAULT 0,
      profit_share    REAL NOT NULL DEFAULT 0,
      created_at      TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, period)
    );
  `);

  // ── Seed default admin if none exists ──────────────────────────────────────
  const adminExists = getQuery("SELECT id FROM users WHERE role = 'admin' LIMIT 1");

  if (!adminExists) {
    const hash = bcrypt.hashSync('Admin@1234', 12);
    const adminUser = runQuery(`
      INSERT INTO users (staff_number, email, password, role)
      VALUES (?, ?, ?, ?)
    `, ['ADMIN001', 'admin@welfare.org', hash, 'admin']);

    runQuery(`
      INSERT INTO profiles (user_id, first_name, surname)
      VALUES (?, ?, ?)
    `, [adminUser.lastInsertRowid, 'System', 'Administrator']);

    console.log('✅ Default admin created: admin@welfare.org / Admin@1234');
  }

  console.log('✅ Database initialized successfully');
  return db;
}

module.exports = { getDb, initializeDatabase, runQuery, getQuery, allQuery, execQuery, saveDb };
