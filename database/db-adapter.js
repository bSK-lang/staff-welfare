// Database adapter - provides unified interface for both SQLite and PostgreSQL
require('dotenv').config();

const usePostgres = !!process.env.DATABASE_URL;

let dbModule;

// In production or when DATABASE_URL is set, only load PostgreSQL
// This prevents SQLite dependencies from being loaded in Vercel
if (usePostgres || process.env.NODE_ENV === 'production') {
  try {
    dbModule = require('./schema-postgres.js');
    if (process.env.NODE_ENV !== 'production') {
      console.log('📊 Using PostgreSQL database');
    }
  } catch (error) {
    console.error('❌ Failed to load PostgreSQL schema:', error.message);
    throw new Error('PostgreSQL database module failed to load. Check DATABASE_URL configuration.');
  }
} else {
  // Only load SQLite in development when DATABASE_URL is not set
  try {
    dbModule = require('./schema.js');
    console.log('📊 Using SQLite database (development mode)');
  } catch (error) {
    console.error('❌ Failed to load SQLite schema:', error.message);
    throw new Error('SQLite database module failed to load. Install sqlite3 or set DATABASE_URL for PostgreSQL.');
  }
}

// Convert SQLite-style query (?) to PostgreSQL ($1, $2, etc.)
function adaptQuery(sql, params = []) {
  if (!usePostgres) {
    return { sql, params };
  }
  
  let paramIndex = 1;
  const adaptedSql = sql.replace(/\?/g, () => `$${paramIndex++}`);
  
  // Convert SQLite functions to PostgreSQL equivalents
  const finalSql = adaptedSql
    .replace(/datetime\('now'\)/gi, 'CURRENT_TIMESTAMP')
    .replace(/date\('now'\)/gi, 'CURRENT_DATE');
  
  return { sql: finalSql, params };
}

// Create a unified database interface
function getDb() {
  const baseDb = dbModule.getDb();
  
  if (!usePostgres) {
    // SQLite - return as is
    return baseDb;
  }
  
  // PostgreSQL - wrap methods to provide SQLite-like interface
  return {
    async get(sql, params = []) {
      const query = adaptQuery(sql, params);
      return await baseDb.get(query.sql, query.params);
    },
    
    async all(sql, params = []) {
      const query = adaptQuery(sql, params);
      return await baseDb.all(query.sql, query.params);
    },
    
    async run(sql, params = []) {
      const query = adaptQuery(sql, params);
      const result = await baseDb.run(query.sql, query.params);
      return {
        lastInsertRowid: result.lastID,
        changes: result.changes
      };
    },
    
    // For PostgreSQL, prepare returns an object with async methods
    prepare(sql) {
      const query = adaptQuery(sql, []);
      return {
        get: async (...params) => {
          const finalQuery = adaptQuery(sql, params);
          return await baseDb.get(finalQuery.sql, finalQuery.params);
        },
        all: async (...params) => {
          const finalQuery = adaptQuery(sql, params);
          return await baseDb.all(finalQuery.sql, finalQuery.params);
        },
        run: async (...params) => {
          const finalQuery = adaptQuery(sql, params);
          const result = await baseDb.run(finalQuery.sql, finalQuery.params);
          return {
            lastInsertRowid: result.lastID,
            changes: result.changes
          };
        }
      };
    },
    
    // Transaction support
    transaction(fn) {
      // For PostgreSQL, we'll execute the function directly
      // For proper transactions, would need BEGIN/COMMIT/ROLLBACK
      return async () => {
        try {
          await fn();
        } catch (error) {
          throw error;
        }
      };
    }
  };
}

// Export unified interface
module.exports = {
  getDb,
  initializeDatabase: dbModule.initializeDatabase,
  adaptQuery,
  usePostgres
};

