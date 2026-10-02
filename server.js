require('dotenv').config();
// v3 — force redeploy accrued-benefit-fix
const express   = require('express');
const cors      = require('cors');
const helmet    = require('helmet');
const rateLimit = require('express-rate-limit');
const path      = require('path');
const fs        = require('fs');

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
const contactRoutes    = require('./routes/contact.js');
const cronRoutes       = require('./routes/cron.js');

// ── Reconcile loan statuses ───────────────────────────────────────────────────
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
        console.log(`🔧 Loan #${loan.id}: ${loan.status} → ${correctStatus} (balance: ${remaining.toFixed(2)})`);
        fixed++;
      }
    }
    if (fixed > 0) console.log(`✅ Reconciled ${fixed} loan(s) with incorrect status`);
    else console.log('✅ All loan statuses are correct');
  } catch (err) {
    console.error('⚠️  Loan status reconciliation error:', err.message);
  }
}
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
      throw new Error(`Database initialization failed: ${dbInitError.message}. Please try again in a moment.`);
    }
    // Reset error and allow retry
    console.log('⚠️  Retrying database initialization after previous failure');
    dbInitError = null;
    dbInitPromise = null;
  }
  
  if (!dbInitPromise) {
    console.log('🔄 Initializing database...');
    
    // Add comprehensive error logging for Vercel debugging
    
    dbInitPromise = Promise.race([
      initializeDatabase().catch(err => {
        console.error('❌ Database initialization error details:', {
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
      console.log('✅ Database ready');
      reconcileLoanStatuses();
    }).catch(err => {
      console.error('❌ Database initialization failed:', err.message);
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

// Test DB connection endpoint — admin only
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

// ── Security middleware ───────────────────────────────────────────────────────

// Helmet — HSTS, information-disclosure headers, framing protection, etc.
app.use(helmet({
  // ── HSTS: 1 year, include subdomains, eligible for preload ─────────────────
  hsts: {
    maxAge:            31536000,
    includeSubDomains: true,
    preload:           true,
  },

  // ── CSP ─────────────────────────────────────────────────────────────────────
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

  // ── Remove server fingerprinting ────────────────────────────────────────────
  hidePoweredBy: true,

  // ── Other sensible defaults ──────────────────────────────────────────────────
  referrerPolicy:            { policy: 'strict-origin-when-cross-origin' },
  xContentTypeOptions:       true,
  xFrameOptions:             { action: 'deny' },
  xXssProtection:            false,   // deprecated; CSP supersedes it
  crossOriginOpenerPolicy:   { policy: 'same-origin' },
  crossOriginResourcePolicy: { policy: 'same-origin' },
}));

// ── Permissions-Policy: block unused browser features ───────────────────────
app.use((req, res, next) => {
  res.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
  );
  next();
});

// ── CORS: explicit trusted-origin allowlist, no wildcard ─────────────────────
const ALLOWED_ORIGINS = [
  'https://rmustaffwelfarefund.com',
  'https://www.rmustaffwelfarefund.com',
  // Vite dev server and Express dev server (non-production only)
  ...(process.env.NODE_ENV !== 'production'
    ? ['http://localhost:3000', 'http://localhost:5173']
    : []),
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
app.use('/api/cron',          cronRoutes);

// ── React client build — scoped under /app/ ───────────────────────────────────
// Vite builds with base:'/app/' so all assets are at /app/assets/...
// This MUST be registered before any other route handlers.
const REACT_DIST = path.join(__dirname, 'client', 'dist');
if (fs.existsSync(REACT_DIST)) {
  // Serve static assets: /app/assets/index-xxx.js etc.
  app.use('/app', express.static(REACT_DIST));

  // Any /app/* path that isn't a static file → serve index.html (SPA routing)
  app.get('/app/*', (req, res) => {
    res.sendFile(path.join(REACT_DIST, 'index.html'));
  });
}

// Move static file serving after API routes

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

// ── Serve Static Frontend ─────────────────────────────────────────────────────
// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.js')) {
      res.set('Content-Type', 'application/javascript');
    }
    // Never cache HTML files — always serve fresh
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
// Portal routes
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// ── Admin dashboard — temporarily back to stable admin.html ──────────────────
// React admin is being developed; revert to working HTML version while fixed.
const adminCSP = "default-src 'self'; " +
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com; " +
  "script-src-elem 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; " +
  "script-src-attr 'unsafe-inline'; " +
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; " +
  "font-src 'self' https://cdnjs.cloudflare.com; " +
  "img-src 'self' data: https://cdnjs.cloudflare.com; " +
  "connect-src 'self' https://cdnjs.cloudflare.com; " +
  "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';";

function serveAdminHtml(req, res) {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.setHeader('Content-Security-Policy', adminCSP);
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
}

app.get('/admin',        serveAdminHtml);
app.get('/admin/',       serveAdminHtml);
app.get('/admin/simple', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin-simple.html')));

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

// ── SPA fallback ──────────────────────────────────────────────────────────────
// In development Vite runs its own dev server on port 5173 and proxies /api
// to Express. In production the built assets are served from client/dist
// (already registered above with express.static before the route handlers).

// SPA fallback — all /admin/* sub-routes go to React; all others fall back to public/index.html
app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) {
    console.log('Unmatched API route:', req.path);
    return res.status(404).json({ error: 'Not found', path: req.path });
  }

  // Admin sub-routes not explicitly handled → serve old admin.html (React not ready yet)
  if (req.path.startsWith('/admin')) {
    return res.sendFile(path.join(__dirname, 'public', 'admin.html'));
  }

  console.log('📍 Fallback route serving index.html for:', req.path);
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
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
