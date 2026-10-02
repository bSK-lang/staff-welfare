'use strict';

/**
 * ProportionalProfitDistributor
 *
 * Distributes a held profit pool across accounts proportional to each
 * account's balance, using exact decimal arithmetic (decimal.js) so that
 * no floating-point drift occurs and the distributed total matches the
 * pool down to the penny.
 *
 * Tech stack mirrors the rest of this workspace:
 *   - Node.js / CommonJS (require / module.exports)
 *   - sqlite3 v5 (callback API wrapped in Promises)
 *   - decimal.js for precision-safe monetary math
 */

const path    = require('path');
const sqlite3 = require('sqlite3').verbose();
const Decimal = require('decimal.js');

// ── Decimal configuration ─────────────────────────────────────────────────────
// 20 significant digits, ROUND_HALF_UP (standard banker rounding)
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

const DB_FILE = path.join(__dirname, 'profit_system.db');

// ── Low-level Promise wrappers (same pattern as database/schema.js) ───────────

function dbRun(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function dbGet(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row || null);
    });
  });
}

function dbAll(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}

function dbExec(db, sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

// ── Account data class ────────────────────────────────────────────────────────

class Account {
  /**
   * @param {string}  accountId
   * @param {string}  holderName
   * @param {Decimal} balance    – always a Decimal instance internally
   */
  constructor(accountId, holderName, balance) {
    this.account_id  = accountId;
    this.holder_name = holderName;
    this.balance     = balance instanceof Decimal ? balance : new Decimal(balance);
  }
}

// ── Main class ────────────────────────────────────────────────────────────────

class ProportionalProfitDistributor {
  constructor(dbFile = DB_FILE) {
    this._dbFile = dbFile;
    this._db     = null;   // opened lazily by init()
  }

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  /**
   * Opens the database connection and creates/seeds tables.
   * Must be called before any other method.
   */
  async init() {
    this._db = await new Promise((resolve, reject) => {
      const db = new sqlite3.Database(this._dbFile, (err) => {
        if (err) reject(err);
        else resolve(db);
      });
    });

    await dbExec(this._db, 'PRAGMA journal_mode = WAL');
    await dbExec(this._db, 'PRAGMA foreign_keys = ON');

    await dbExec(this._db, `
      CREATE TABLE IF NOT EXISTS accounts (
        account_id  TEXT    PRIMARY KEY,
        holder_name TEXT    NOT NULL,
        balance     NUMERIC NOT NULL
      );

      CREATE TABLE IF NOT EXISTS system_metadata (
        key   TEXT    PRIMARY KEY,
        value NUMERIC NOT NULL
      );
    `);

    // Seed held_profit = 0 only when the row is absent
    await dbRun(
      this._db,
      `INSERT OR IGNORE INTO system_metadata (key, value) VALUES ('held_profit', 0)`
    );
  }

  /**
   * Closes the database connection cleanly.
   */
  close() {
    return new Promise((resolve, reject) => {
      if (!this._db) return resolve();
      this._db.close((err) => {
        if (err) reject(err);
        else { this._db = null; resolve(); }
      });
    });
  }

  // ── Required public methods ─────────────────────────────────────────────────

  /**
   * createAccount(id, name, initialBalance)
   * Inserts a new account.  Throws if id already exists.
   *
   * @param {string}           id
   * @param {string}           name
   * @param {number|string}    initialBalance
   */
  async createAccount(id, name, initialBalance) {
    const balance = new Decimal(initialBalance);
    if (balance.isNegative() && !balance.isZero()) {
      throw new Error(`Initial balance cannot be negative (got ${initialBalance})`);
    }

    await dbRun(
      this._db,
      `INSERT INTO accounts (account_id, holder_name, balance) VALUES (?, ?, ?)`,
      [id, name, balance.toFixed(2)]
    );
  }

  /**
   * holdProfit(amount)
   * Atomically adds a positive amount to the held_profit pool.
   *
   * @param {number|string} amount
   */
  async holdProfit(amount) {
    const d = new Decimal(amount);
    if (!d.isPositive() || d.isZero()) {
      throw new Error(`holdProfit requires a positive amount (got ${amount})`);
    }

    await dbRun(
      this._db,
      `UPDATE system_metadata
          SET value = CAST(value AS NUMERIC) + ?
        WHERE key = 'held_profit'`,
      [d.toFixed(2)]
    );
  }

  /**
   * shareProfitProportionally()
   *
   * Distributes the entire held_profit pool across all accounts in
   * proportion to their balances.  Runs atomically; rolls back on any error.
   *
   * Rounding remainder (fractional cent) is assigned to the last account
   * so the distributed total equals the pool exactly.
   */
  async shareProfitProportionally() {
    const db = this._db;

    // ── Begin explicit transaction ──────────────────────────────────────────
    await dbRun(db, 'BEGIN IMMEDIATE');

    try {
      // 1. Read held profit
      const metaRow = await dbGet(
        db,
        `SELECT value FROM system_metadata WHERE key = 'held_profit'`
      );
      const heldProfit = new Decimal(metaRow.value);

      if (heldProfit.lte(0)) {
        await dbRun(db, 'ROLLBACK');
        console.log('⚠️  shareProfitProportionally: held_profit is 0 or negative — nothing to distribute.');
        return;
      }

      // 2. Load all accounts
      const rows = await dbAll(db, `SELECT account_id, holder_name, balance FROM accounts`);

      if (rows.length === 0) {
        await dbRun(db, 'ROLLBACK');
        console.log('⚠️  shareProfitProportionally: no accounts found — rolled back.');
        return;
      }

      const accounts = rows.map(
        r => new Account(r.account_id, r.holder_name, r.balance)
      );

      // 3. Sum total balance (exact)
      const totalBalance = accounts.reduce(
        (sum, a) => sum.plus(a.balance),
        new Decimal(0)
      );

      if (totalBalance.lte(0)) {
        await dbRun(db, 'ROLLBACK');
        console.log('⚠️  shareProfitProportionally: total balance is 0 — rolled back.');
        return;
      }

      // 4. Calculate each account's proportional share (2 d.p.)
      const TWO_DP = 2;
      let distributed = new Decimal(0);
      const shares = accounts.map((account, idx) => {
        const isLast = idx === accounts.length - 1;
        let share;

        if (isLast) {
          // Give the remainder to the last account to avoid penny gaps
          share = heldProfit.minus(distributed);
        } else {
          share = heldProfit
            .times(account.balance)
            .dividedBy(totalBalance)
            .toDecimalPlaces(TWO_DP, Decimal.ROUND_HALF_UP);
          distributed = distributed.plus(share);
        }

        return { account, share };
      });

      // 5. Batch-update balances using a prepared-style loop
      //    sqlite3 doesn't support multi-row updates, so we loop — each
      //    statement is already inside our BEGIN/COMMIT block (batched).
      for (const { account, share } of shares) {
        const newBalance = account.balance.plus(share).toFixed(TWO_DP);
        await dbRun(
          db,
          `UPDATE accounts SET balance = ? WHERE account_id = ?`,
          [newBalance, account.account_id]
        );
      }

      // 6. Reset held_profit to 0
      await dbRun(
        db,
        `UPDATE system_metadata SET value = 0 WHERE key = 'held_profit'`
      );

      // ── Commit ─────────────────────────────────────────────────────────────
      await dbRun(db, 'COMMIT');

      console.log(`✅ Distributed ${heldProfit.toFixed(TWO_DP)} across ${accounts.length} account(s).`);
      shares.forEach(({ account, share }) => {
        console.log(`   ${account.holder_name.padEnd(20)} +${share.toFixed(TWO_DP)}`);
      });

    } catch (err) {
      await dbRun(db, 'ROLLBACK').catch(() => {});  // best-effort rollback
      throw err;
    }
  }

  /**
   * displayStatus()
   * Prints the current held_profit pool and every account balance.
   */
  async displayStatus() {
    const metaRow  = await dbGet(
      this._db,
      `SELECT value FROM system_metadata WHERE key = 'held_profit'`
    );
    const accounts = await dbAll(
      this._db,
      `SELECT account_id, holder_name, balance FROM accounts ORDER BY account_id`
    );

    const heldProfit = new Decimal(metaRow ? metaRow.value : 0);

    console.log('\n─────────────────────────────────────────');
    console.log(`  Held Profit Pool : GHC ${heldProfit.toFixed(2)}`);
    console.log('─────────────────────────────────────────');

    if (accounts.length === 0) {
      console.log('  (no accounts)');
    } else {
      accounts.forEach(row => {
        const bal = new Decimal(row.balance);
        console.log(
          `  ${row.account_id.padEnd(10)}  ${row.holder_name.padEnd(20)}  GHC ${bal.toFixed(2)}`
        );
      });
    }
    console.log('─────────────────────────────────────────\n');
  }
}

// ── Runnable example / integration test ──────────────────────────────────────

async function runExample() {
  const distributor = new ProportionalProfitDistributor();

  try {
    await distributor.init();
    console.log('✅ Database initialised:', DB_FILE);

    // ── Create accounts ──────────────────────────────────────────────────────
    // INSERT OR IGNORE so the script is safely re-runnable
    const insertAccount = (id, name, balance) =>
      dbRun(
        distributor._db,
        `INSERT OR IGNORE INTO accounts (account_id, holder_name, balance) VALUES (?, ?, ?)`,
        [id, name, new Decimal(balance).toFixed(2)]
      );

    await insertAccount('ACC-001', 'Kwame Mensah',    '5000.00');
    await insertAccount('ACC-002', 'Abena Asante',   '3000.00');
    await insertAccount('ACC-003', 'Kofi Boateng',   '2000.00');
    console.log('✅ Accounts seeded.');

    // ── Show initial status ──────────────────────────────────────────────────
    console.log('\n📊 INITIAL STATUS:');
    await distributor.displayStatus();

    // ── Hold some profit ─────────────────────────────────────────────────────
    await distributor.holdProfit('1000.00');
    console.log('💰 Held GHC 1,000.00 profit.');

    await distributor.holdProfit('234.57');
    console.log('💰 Held GHC 234.57 more profit.');

    console.log('\n📊 STATUS AFTER HOLDING PROFIT:');
    await distributor.displayStatus();

    // ── Distribute ───────────────────────────────────────────────────────────
    console.log('🔄 Distributing profit proportionally...\n');
    await distributor.shareProfitProportionally();

    // ── Show final status ────────────────────────────────────────────────────
    console.log('\n📊 FINAL STATUS (after distribution):');
    await distributor.displayStatus();

    // ── Verify: calling distribute again with 0 pool is safe ─────────────────
    console.log('🧪 Attempting distribution with empty pool (should abort gracefully):');
    await distributor.shareProfitProportionally();

  } catch (err) {
    console.error('❌ Error during example run:', err);
  } finally {
    await distributor.close();
    console.log('✅ Database connection closed.');
  }
}

// Run if executed directly: node profit-distributor.js
if (require.main === module) {
  runExample();
}

// ── Exports ───────────────────────────────────────────────────────────────────
module.exports = { ProportionalProfitDistributor, Account };
