require('dotenv').config();
// v3 ÔÇö force redeploy accrued-benefit-fix
const express   = require('express');
const cors      = require('cors');
const helmet    = require('helmet');
const rateLimit = require('express-rate-limit');
const path      = require('path');

const { initializeDatabase, usePostgres } = require('./database/db-adapter.js');

console.log(`\n­ƒôè Using database: ${usePostgres ? 'PostgreSQL' : 'SQLite'}`);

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
const contactRoutes    = require('./routes/contact.js');
const cronRoutes       = require('./routes/cron.js');

// ÔöÇÔöÇ Reconcile loan statuses ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
// Runs once after DB init. Sets loans to 'active' if they have an outstanding
// balance, and 'closed' if fully repaid. Fixes any status drift.
async function reconcileLoanStatuses() {
  try {
    const { getDb } = require('./database/db-adapter.js');
    const db = getDb();

    // Fetch all non-pending, non-rejected loans
    const loans = await db.prepare(`
      SELECT id, amount_disbursed, interest_rate, status
      FROM loans
      WHERE status IN ('active', 'closed')
    `).all();

    let fixed = 0;
    for (const loan of loans) {
      const rate = loan.interest_rate || 0;
      const ratePercent = rate < 1 ? rate * 100 : rate;
      const totalOwed = parseFloat(loan.amount_disbursed) * (1 + ratePercent / 100);

      const repRow = await db.prepare(`
        SELECT COALESCE(SUM(CASE WHEN type='recovery' THEN amount ELSE 0 END), 0) AS recovered
        FROM loan_repayments WHERE loan_id = ?
      `).get(loan.id);

      const recovered = parseFloat(repRow.recovered) || 0;
      const remaining = totalOwed - recovered;
      const correctStatus = remaining <= 0 ? 'closed' : 'active';

      if (loan.status !== correctStatus) {
        await db.prepare(
          `UPDATE loans SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
        ).run(correctStatus, loan.id);
        console.log(`­ƒöº Loan #${loan.id}: ${loan.status} ÔåÆ ${correctStatus} (balance: ${remaining.toFixed(2)})`);
        fixed++;
      }
    }
    if (fixed > 0) console.log(`Ô£à Reconciled ${fixed} loan(s) with incorrect status`);
    else console.log('Ô£à All loan statuses are correct');
  } catch (err) {
    console.error('ÔÜá´©Å  Loan status reconciliation error:', err.message);
  }
}
// ÔöÇÔöÇ Init DB (async) ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
let dbInitialized = false;
let dbInitPromise = null;
let dbInitError = null;

async function ensureDbInitialized() {
  if (dbInitialized) return;
  
  if (dbInitError) {
    // If initialization failed, allow retry after 2 seconds (reduced from 5)
    const now = Date.now();
    if (now - dbInitError.timestamp < 2000) {
      throw new Error(`Database initialization failed: ${dbInitError.message}. Please try again in a moment.`);
    }
    // Reset error and allow retry
    console.log('ÔÜá´©Å  Retrying database initialization after previous failure');
    dbInitError = null;
    dbInitPromise = null;
  }
  
  if (!dbInitPromise) {
    console.log('­ƒöä Initializing database...');
    
    // Add comprehensive error logging for Vercel debugging
    
    dbInitPromise = Promise.race([
      initializeDatabase().catch(err => {
        console.error('ÔØî Database initialization error details:', {
          message: err.message,
          stack: err.stack,
          code: err.code,
          errno: err.errno
        });
        throw err;
      }),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Database initialization timeout after 15s')), 15000)
      )
    ]).then(() => {
      dbInitialized = true;
      console.log('Ô£à Database ready');
      reconcileLoanStatuses();
    }).catch(err => {
      console.error('ÔØî Database initialization failed:', err.message);
      console.error('Full error:', err);
      dbInitError = { message: err.message, timestamp: Date.now(), fullError: err };
      dbInitPromise = null;
      throw err;
    });
  }
  
  return dbInitPromise;
}

// Start initialization immediately when module loads
// This runs once per container lifetime in serverless
ensureDbInitialized().catch(err => {
  console.error('ÔÜá´©Å  Pre-initialization failed (will retry on first request):', err.message);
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

// Database health check endpoint
app.get('/api/health', async (req, res) => {
  const healthInfo = {
    status: 'ok',
    database: usePostgres ? 'PostgreSQL' : 'SQLite',
    dbInitialized,
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  };
  if (dbInitialized) {
    try {
      const { getDb } = require('./database/db-adapter.js');
      await getDb().get('SELECT 1 as test');
      healthInfo.dbConnection = 'working';
    } catch (err) {
      healthInfo.dbConnection = 'failed';
    }
  }
  res.json(healthInfo);
});

// Test DB connection endpoint ÔÇö admin only
app.get('/api/test-db', async (req, res) => {
  // Verify admin JWT
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorised' });
  try {
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type !== 'admin') return res.status(403).json({ error: 'Admin only' });
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
  try {
    if (!process.env.DATABASE_URL) return res.json({ error: 'DATABASE_URL not set' });
    const { query } = require('./database/schema-postgres.js');
    const result = await query('SELECT NOW() AS time');
    res.json({ success: true, time: result.rows[0].time, driver: '@neondatabase/serverless' });
  } catch (error) {
    res.json({ error: error.message });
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

// ÔöÇÔöÇ Security middleware ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ

// Helmet ÔÇö HSTS, information-disclosure headers, framing protection, etc.
app.use(helmet({
  // ÔöÇÔöÇ HSTS: 1 year, include subdomains, eligible for preload ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
  hsts: {
    maxAge:            31536000,
    includeSubDomains: true,
    preload:           true,
  },

  // ÔöÇÔöÇ CSP ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
  // unsafe-inline is required because the admin/staff pages have large inline
  // script blocks. unsafe-eval is kept only because jsPDF requires it.
  // connectSrc is restricted to self only.
  contentSecurityPolicy: {
    directives: {
      defaultSrc:     ["'self'"],
      scriptSrc:      ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdnjs.cloudflare.com"],
      scriptSrcElem:  ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      scriptSrcAttr:  ["'unsafe-inline'"],
      styleSrc:       ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      fontSrc:        ["'self'", "https://cdnjs.cloudflare.com"],
      imgSrc:         ["'self'", "data:", "blob:"],
      connectSrc:     ["'self'"],
      objectSrc:      ["'none'"],
      baseUri:        ["'self'"],
      formAction:     ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },

  // ÔöÇÔöÇ Remove server fingerprinting ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
  hidePoweredBy: true,

  // ÔöÇÔöÇ Other sensible defaults ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
  referrerPolicy:            { policy: 'strict-origin-when-cross-origin' },
  xContentTypeOptions:       true,
  xFrameOptions:             { action: 'deny' },
  xXssProtection:            false,   // deprecated; CSP supersedes it
  crossOriginOpenerPolicy:   { policy: 'same-origin' },
  crossOriginResourcePolicy: { policy: 'same-origin' },
}));

// ÔöÇÔöÇ Permissions-Policy: block unused browser features ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
app.use((req, res, next) => {
  res.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
  );
  next();
});

// ÔöÇÔöÇ CORS: explicit trusted-origin allowlist, no wildcard ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
const ALLOWED_ORIGINS = [
  'https://rmustaffwelfarefund.com',
  'https://www.rmustaffwelfarefund.com',
  // Add Vercel preview URLs during development:
  ...(process.env.NODE_ENV !== 'production' ? ['http://localhost:3000'] : []),
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow server-to-server requests (no Origin header) and listed origins
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: origin '${origin}' not allowed`));
    }
  },
  credentials: true,
  methods:     ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: { error: 'Too many login attempts, please try again later.' }
});

// ÔöÇÔöÇ API Routes ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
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
app.use('/api/cron',          cronRoutes);

// Move static file serving after API routes

// ── Next.js static export ─────────────────────────────────────────────────────
// 'next build' with output:'export' generates a fully static site in out/.
// Serve it FIRST so /assets, /_next/, etc. are resolved before route handlers.
const NEXT_OUT = path.join(__dirname, 'out');
if (fs.existsSync(NEXT_OUT)) {
  app.use(express.static(NEXT_OUT, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  }));
}

app.use('/js', express.static(path.join(__dirname, 'public/js'), {
  setHeaders: (res, filePath) => {
    res.set('Content-Type', 'application/javascript');
  }
}));

app.use('/css', express.static(path.join(__dirname, 'public/css'), {
  setHeaders: (res, filePath) => {
    res.set('Content-Type', 'text/css');
  }
}));

// ÔöÇÔöÇ Serve Static Frontend ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.js')) {
      res.set('Content-Type', 'application/javascript');
    }
    // Never cache HTML files ÔÇö always serve fresh
    if (filePath.endsWith('.html')) {
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
    }
  }
}));

// Special handler to ensure JS files are served with correct content-type
app.get('/js/*.js', (req, res, next) => {
  res.set('Content-Type', 'application/javascript');
  next();
});

// -- Legal pages now served by Next.js -- no Express handlers needed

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
// Portal routes
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Admin dashboard routes - handle both /admin and /admin/
app.get('/admin', (req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  // Override CSP for admin page to allow inline scripts and cdnjs
  res.setHeader('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com; " +
    "script-src-elem 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; " +
    "script-src-attr 'unsafe-inline'; " +
    "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; " +
    "font-src 'self' https://cdnjs.cloudflare.com; " +
    "img-src 'self' data: https://cdnjs.cloudflare.com; " +
    "connect-src 'self' https://cdnjs.cloudflare.com; " +
    "object-src 'none'; " +
    "base-uri 'self'; " +
    "form-action 'self'; " +
    "frame-ancestors 'none';"
  );
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/admin/', (req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  // Override CSP for admin page to allow inline scripts and cdnjs
  res.setHeader('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com; " +
    "script-src-elem 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; " +
    "script-src-attr 'unsafe-inline'; " +
    "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; " +
    "font-src 'self' https://cdnjs.cloudflare.com; " +
    "img-src 'self' data: https://cdnjs.cloudflare.com; " +
    "connect-src 'self' https://cdnjs.cloudflare.com; " +
    "object-src 'none'; " +
    "base-uri 'self'; " +
    "form-action 'self'; " +
    "frame-ancestors 'none';"
  );
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Emergency admin page without external JS dependencies
app.get('/admin/simple', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin-simple.html'));
});

app.get('/admin/login', async (req, res) => {
  try {
    console.log('­ƒôì Admin login page requested');
    console.log('Request headers:', {
      userAgent: req.headers['user-agent'],
      origin: req.headers.origin,
      referer: req.headers.referer
    });
    
    // Ensure database is initialized before serving the page
    await ensureDbInitialized();
    console.log('Ô£à Database verified for admin login page');
    
    const filePath = path.join(__dirname, 'public', 'admin', 'login.html');
    console.log('­ƒôä Serving file:', filePath);
    
    // Check if file exists
    const fs = require('fs');
    if (!fs.existsSync(filePath)) {
      console.error('ÔØî Admin login file not found:', filePath);
      return res.status(404).send(`
        <h1>Admin Login Page Not Found</h1>
        <p>The admin login page could not be found.</p>
        <p>Expected location: ${filePath}</p>
        <a href="/login">ÔåÉ Go to Staff Login</a>
      `);
    }
    
    res.sendFile(filePath);
    console.log('Ô£à Admin login page served successfully');
    
  } catch (error) {
    console.error('ÔØî Error serving admin login page:', error);
    console.error('Error stack:', error.stack);
    
    // Send error page instead of crashing
    res.status(500).send(`
      <html>
        <head>
          <title>Admin Login - Service Error</title>
          <style>
            body { font-family: Arial, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; }
            .error { background: #fee; border: 1px solid #fcc; padding: 15px; border-radius: 5px; }
            .retry { background: #def; border: 1px solid #bce; padding: 10px; border-radius: 5px; margin-top: 15px; }
          </style>
        </head>
        <body>
          <h1>­ƒöº Admin Login - Temporary Service Issue</h1>
          <div class="error">
            <p><strong>Service Error:</strong> Unable to load the admin login page.</p>
            <p><strong>Error:</strong> ${error.message}</p>
          </div>
          <div class="retry">
            <p><strong>Please try:</strong></p>
            <ul>
              <li><a href="/admin/login">Refresh this page</a></li>
              <li><a href="/login">Use Staff Login</a></li>
              <li>Wait a moment and try again</li>
            </ul>
          </div>
          <script>
            // Auto-retry after 8 seconds (gives DB time to finish initializing)
            setTimeout(() => {
              console.log('Auto-retrying admin login page...');
              window.location.reload();
            }, 8000);
          </script>
        </body>
      </html>
    `);
  }
});

app.get('/staff', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'staff.html'));
});

app.get('/change-password', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'change-password-required.html'));
});

// -- Public landing pages now served by Next.js --
// /about, /benefits, /apply, /faq, /enquiries are all Next.js routes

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

// -- .html legacy redirects for pages now owned by Next.js --
// Next.js handles /about, /benefits, /apply, /faq, /enquiries directly.
// Keep .html -> clean URL redirects so old bookmarks still work.
app.get('/about.html',     (req, res) => res.redirect(301, '/about'));
app.get('/benefits.html',  (req, res) => res.redirect(301, '/benefits'));
app.get('/apply.html',     (req, res) => res.redirect(301, '/apply'));
app.get('/faq.html',       (req, res) => res.redirect(301, '/faq'));
app.get('/enquiries.html', (req, res) => res.redirect(301, '/enquiries'));

// ── Next.js static export catch-all ──────────────────────────────────────────
// For routes owned by Next.js, serve the corresponding out/*.html file.
// This handles /about, /benefits, /faq, /apply, /enquiries, / etc.
const NEXT_ROUTES = ['/', '/about', '/benefits', '/faq', '/apply', '/enquiries',
  '/privacy-policy', '/terms-and-conditions', '/cookie-policy'];

NEXT_ROUTES.forEach(route => {
  app.get(route, (req, res, next) => {
    if (!fs.existsSync(NEXT_OUT)) return next();
    const htmlFile = route === '/'
      ? path.join(NEXT_OUT, 'index.html')
      : path.join(NEXT_OUT, route.slice(1), 'index.html');
    if (fs.existsSync(htmlFile)) {
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      return res.sendFile(htmlFile);
    }
    next();
  });
});

app.get('/resources.html', (req, res) => {
  res.redirect(301, '/resources');
});

// SPA fallback ÔÇö serve index for any non-API route (but not admin routes)
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api') && !req.path.startsWith('/admin')) {
    console.log('­ƒôì Fallback route serving index.html for:', req.path);
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  } else {
    // If it's an admin route that didn't match, send 404
    console.log('ÔØî Unmatched route:', req.path);
    res.status(404).send('Page not found');
  }
});

// ÔöÇÔöÇ Global error handler ÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇÔöÇ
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
  console.error('ÔØî UNCAUGHT EXCEPTION:', error);
  // In serverless, the function will be terminated anyway
  // Just log it for debugging
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('ÔØî UNHANDLED REJECTION at:', promise, 'reason:', reason);
  // Log but don't exit in serverless environment
});

// Export for Vercel serverless
module.exports = app;

// Local development server
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`\n­ƒÜÇ RMU Staff Welfare Fund running at http://localhost:${PORT}`);
    console.log(`   Login Portal ÔåÆ http://localhost:${PORT}/login\n`);
  });
}
