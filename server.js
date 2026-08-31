require('dotenv').config();
const express   = require('express');
const cors      = require('cors');
const helmet    = require('helmet');
const rateLimit = require('express-rate-limit');
const path      = require('path');

const { initializeDatabase, usePostgres } = require('./database/db-adapter.js');

console.log(`\n📊 Using database: ${usePostgres ? 'PostgreSQL' : 'SQLite'}`);

// Pre-load all route modules so Vercel bundles them
// This ensures they're included in the serverless function
const authRoutes = require('./routes/auth.js');
const profileRoutes = require('./routes/profile.js');
const contributionsRoutes = require('./routes/contributions.js');
const loansRoutes = require('./routes/loans.js');
const benefitsRoutes = require('./routes/benefits.js');
const overheadsRoutes = require('./routes/overheads.js');
const ledgerRoutes = require('./routes/ledger.js');
const adminRoutes = require('./routes/admin.js');
const historicalRoutes = require('./routes/historical-import.js');
const applicationsRoutes = require('./routes/applications.js');
const migrationsRoutes = require('./routes/migrations.js');
const contactRoutes = require('./routes/contact.js');
// ── Init DB (async) ───────────────────────────────────────────────────────────
let dbInitialized = false;
let dbInitPromise = null;
let dbInitError = null;

async function ensureDbInitialized() {
  if (dbInitialized) return;
  
  if (dbInitError) {
    // If initialization failed, allow retry after 2 seconds (reduced from 5)
    const now = Date.now();
    if (now - dbInitError.timestamp < 2000) {
      throw new Error('Database initialization failed. Please try again in a moment.');
    }
    // Reset error and allow retry
    console.log('⚠️  Retrying database initialization after previous failure');
    dbInitError = null;
    dbInitPromise = null;
  }
  
  if (!dbInitPromise) {
    console.log('🔄 Initializing database...');
    dbInitPromise = Promise.race([
      initializeDatabase(),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Database initialization timeout after 5s')), 5000)
      )
    ]).then(() => {
      dbInitialized = true;
      console.log('✅ Database ready');
    }).catch(err => {
      console.error('❌ Database initialization failed:', err.message);
      dbInitError = { message: err.message, timestamp: Date.now() };
      dbInitPromise = null;
      throw err;
    });
  }
  
  return dbInitPromise;
}

// Start initialization immediately when module loads
// This runs once per container lifetime in serverless
console.log('🚀 Pre-initializing database on module load...');
ensureDbInitialized().catch(err => {
  console.error('⚠️  Pre-initialization failed (will retry on first request):', err.message);
});

const app = express();

// Simple ping endpoint that bypasses DB check (must be before DB middleware)
app.get('/api/ping', (req, res) => {
  res.json({ 
    pong: true, 
    timestamp: Date.now(),
    dbInitialized: dbInitialized,
    dbError: dbInitError ? dbInitError.message : null
  });
});

// Test DB connection endpoint
app.get('/api/test-db', async (req, res) => {
  try {
    if (!process.env.DATABASE_URL) {
      return res.json({ 
        error: 'DATABASE_URL not set',
        hasDbUrl: false
      });
    }
    
    const { Pool } = require('pg');
    const testPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 5000
    });
    
    const result = await testPool.query('SELECT NOW() as time, version() as version');
    await testPool.end();
    
    res.json({
      success: true,
      time: result.rows[0].time,
      version: result.rows[0].version.substring(0, 50)
    });
  } catch (error) {
    res.json({
      error: error.message,
      code: error.code,
      hasDbUrl: !!process.env.DATABASE_URL
    });
  }
});

// Middleware to ensure DB is ready before handling requests
app.use(async (req, res, next) => {
  // Skip DB check for static assets and ping endpoint
  if (
    req.path === '/api/ping' ||
    req.path === '/api/health' ||
    req.path === '/favicon.ico' ||
    req.path.startsWith('/css/') ||
    req.path.startsWith('/js/') ||
    req.path.startsWith('/images/') ||
    req.path.startsWith('/uploads/') ||
    req.path.endsWith('.html') ||
    req.path === '/' ||
    !req.path.startsWith('/api/')
  ) {
    return next();
  }
  
  try {
    await ensureDbInitialized();
    next();
  } catch (error) {
    console.error('Database initialization error:', {
      message: error.message,
      path: req.path,
      timestamp: new Date().toISOString()
    });
    res.status(503).json({ 
      error: 'Service temporarily unavailable. Database is initializing.',
      detail: process.env.NODE_ENV === 'development' ? error.message : 'Please try again in a moment.'
    });
  }
});

// ── Security middleware ───────────────────────────────────────────────────────
// Content Security Policy configuration
// Note: Using 'unsafe-inline' is necessary due to extensive inline scripts/styles in HTML
// For improved security score, consider refactoring inline handlers to external JS files
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      scriptSrcAttr: ["'unsafe-inline'"], // Required for onclick handlers
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      fontSrc: ["'self'", "https://cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "https:"],
      frameSrc: ["https://www.google.com"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: []
    }
  }
}));
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: { error: 'Too many login attempts, please try again later.' }
});

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',          authLimiter, authRoutes);
app.use('/api/profile',       profileRoutes);
app.use('/api/contributions', contributionsRoutes);
app.use('/api/loans',         loansRoutes);
app.use('/api/benefits',      benefitsRoutes);
app.use('/api/overheads',     overheadsRoutes);
app.use('/api/ledger',        ledgerRoutes);
app.use('/api/admin',         adminRoutes);
app.use('/api/historical',    historicalRoutes);
app.use('/api/applications',  applicationsRoutes);
app.use('/api/migrations',    migrationsRoutes);
app.use('/api/contact',       contactRoutes);

// ── Serve Static Frontend ─────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ── Clean URL Routes for Legal Pages ──────────────────────────────────────────
app.get('/privacy-policy', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'privacy-policy.html'));
});

app.get('/terms-and-conditions', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'terms-and-conditions.html'));
});

app.get('/cookie-policy', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'cookie-policy.html'));
});

// Health check endpoint for debugging
app.get('/api/health', async (req, res) => {
  const healthInfo = {
    status: 'ok',
    database: usePostgres ? 'PostgreSQL' : 'SQLite',
    dbInitialized: dbInitialized,
    dbError: dbInitError ? dbInitError.message : null,
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
    hasDbUrl: !!process.env.DATABASE_URL,
    hasResendKey: !!process.env.RESEND_API_KEY
  };
  
  // Try to test database connection
  if (dbInitialized) {
    try {
      const { getDb } = require('./database/db-adapter.js');
      const db = getDb();
      await db.get('SELECT 1 as test');
      healthInfo.dbConnection = 'working';
    } catch (err) {
      healthInfo.dbConnection = 'failed';
      healthInfo.dbConnectionError = err.message;
    }
  }
  
  res.json(healthInfo);
});

// ── Clean URL Routes (without .html) ──────────────────────────────────────────
// Portal routes
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/admin/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'login.html'));
});

app.get('/staff', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'staff.html'));
});

app.get('/change-password', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'change-password-required.html'));
});

// Landing page routes
app.get('/about', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'about.html'));
});

app.get('/benefits', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'benefits.html'));
});

app.get('/apply', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'apply.html'));
});

app.get('/faq', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'faq.html'));
});

app.get('/enquiries', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'enquiries.html'));
});

// Legacy routes with .html extension (redirect to clean URLs)
app.get('/login.html', (req, res) => {
  res.redirect(301, '/login');
});

app.get('/admin.html', (req, res) => {
  res.redirect(301, '/admin');
});

app.get('/staff.html', (req, res) => {
  res.redirect(301, '/staff');
});

app.get('/about.html', (req, res) => {
  res.redirect(301, '/about');
});

app.get('/benefits.html', (req, res) => {
  res.redirect(301, '/benefits');
});

app.get('/apply.html', (req, res) => {
  res.redirect(301, '/apply');
});

app.get('/faq.html', (req, res) => {
  res.redirect(301, '/faq');
});

app.get('/enquiries.html', (req, res) => {
  res.redirect(301, '/enquiries');
});

app.get('/resources.html', (req, res) => {
  res.redirect(301, '/resources');
});

// SPA fallback — serve index for any non-API route
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  // Log error details for debugging
  console.error('Global error handler caught:', {
    error: err.message,
    stack: process.env.NODE_ENV !== 'production' ? err.stack : undefined,
    url: req.url,
    method: req.method,
    timestamp: new Date().toISOString()
  });
  
  // Send safe error response
  if (!res.headersSent) {
    res.status(err.status || 500).json({ 
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'development' ? err.message : 'An unexpected error occurred. Please try again later.',
      requestId: req.headers['x-vercel-id'] || 'unknown'
    });
  }
});

// Handle 404s
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Not found',
    path: req.path
  });
});

// Process-level error handlers for uncaught errors
process.on('uncaughtException', (error) => {
  console.error('❌ UNCAUGHT EXCEPTION:', error);
  // In serverless, the function will be terminated anyway
  // Just log it for debugging
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ UNHANDLED REJECTION at:', promise, 'reason:', reason);
  // Log but don't exit in serverless environment
});

// Export for Vercel serverless
module.exports = app;

// Local development server
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`\n🚀 RMU Staff Welfare Fund running at http://localhost:${PORT}`);
    console.log(`   Login Portal → http://localhost:${PORT}/login\n`);
  });
}
