require('dotenv').config();
// v3 — force redeploy accrued-benefit-fix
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
    console.log('Environment check:');
    console.log('- NODE_ENV:', process.env.NODE_ENV);
    console.log('- DATABASE_URL exists:', !!process.env.DATABASE_URL);
    console.log('- VERCEL:', process.env.VERCEL);
    console.log('- AWS_LAMBDA_FUNCTION_NAME:', process.env.AWS_LAMBDA_FUNCTION_NAME);
    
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
        setTimeout(() => reject(new Error('Database initialization timeout after 5s')), 5000)
      )
    ]).then(() => {
      dbInitialized = true;
      console.log('✅ Database ready');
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

// Database health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    console.log('🩺 Health check requested');
    
    if (!dbInitialized) {
      console.log('⚠️  Database not initialized, attempting init...');
      await ensureDbInitialized();
    }
    
    const { getDb } = require('./database/db-adapter.js');
    const db = getDb();
    
    // Test database connection
    const testQuery = usePostgres 
      ? 'SELECT NOW() as test_time' 
      : 'SELECT datetime("now") as test_time';
    
    const result = await Promise.race([
      usePostgres 
        ? db.query(testQuery)
        : db.get(testQuery),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Health check timeout')), 3000)
      )
    ]);
    
    const testTime = usePostgres ? result.rows[0].test_time : result.test_time;
    
    res.json({
      status: 'healthy',
      timestamp: Date.now(),
      database: usePostgres ? 'PostgreSQL' : 'SQLite',
      dbInitialized: true,
      testTime: testTime,
      environment: process.env.NODE_ENV || 'development'
    });
    
  } catch (error) {
    console.error('❌ Health check failed:', error);
    res.status(500).json({
      status: 'unhealthy',
      timestamp: Date.now(),
      error: error.message,
      dbInitialized: dbInitialized,
      dbError: dbInitError?.message
    });
  }
});

// Test DB connection endpoint
app.get('/api/test-db', async (req, res) => {
  try {
    if (!process.env.DATABASE_URL) {
      return res.json({ error: 'DATABASE_URL not set', hasDbUrl: false });
    }
    const { query } = require('./database/schema-postgres.js');
    const result = await query('SELECT NOW() AS time, version() AS version');
    res.json({
      success: true,
      time:    result.rows[0].time,
      version: result.rows[0].version.substring(0, 50),
      driver:  '@neondatabase/serverless'
    });
  } catch (error) {
    res.json({ error: error.message, hasDbUrl: !!process.env.DATABASE_URL });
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
const crypto = require('crypto');

// Generate a fresh nonce per request for CSP script-src
app.use((req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
  next();
});

// Helmet — HSTS, CSP, information-disclosure headers, etc.
app.use((req, res, next) => {
  helmet({
    // ── HSTS: 1 year, include subdomains, eligible for preload ───────────────
    hsts: {
      maxAge:            31536000,
      includeSubDomains: true,
      preload:           true,
    },

    // ── CSP: nonce-based, no unsafe-inline / unsafe-eval ────────────────────
    // The admin page loads jsPDF from cdnjs so we whitelist that host only.
    // All inline scripts must use the per-request nonce.
    contentSecurityPolicy: {
      directives: {
        defaultSrc:     ["'self'"],
        scriptSrc:      ["'self'", `'nonce-${res.locals.cspNonce}'`, "https://cdnjs.cloudflare.com"],
        scriptSrcElem:  ["'self'", `'nonce-${res.locals.cspNonce}'`, "https://cdnjs.cloudflare.com"],
        scriptSrcAttr:  ["'none'"],
        styleSrc:       ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
        fontSrc:        ["'self'", "https://cdnjs.cloudflare.com"],
        imgSrc:         ["'self'", "data:"],
        connectSrc:     ["'self'"],
        objectSrc:      ["'none'"],
        baseUri:        ["'self'"],
        formAction:     ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: [],
      },
    },

    // ── Remove server fingerprinting headers ─────────────────────────────────
    hidePoweredBy: true,               // removes X-Powered-By: Express
    xPoweredBy:    false,

    // ── Other sensible defaults ───────────────────────────────────────────────
    referrerPolicy:         { policy: 'strict-origin-when-cross-origin' },
    xContentTypeOptions:    true,      // X-Content-Type-Options: nosniff
    xFrameOptions:          { action: 'deny' },
    xXssProtection:         false,     // deprecated; CSP supersedes it
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
  })(req, res, next);
});

// ── Permissions-Policy: disable unused browser features ─────────────────────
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
  // Add proper headers for JavaScript files
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.js')) {
      res.set('Content-Type', 'application/javascript');
      console.log('📜 Serving JS file:', filePath);
    }
    // Never cache HTML files — always serve fresh
    if (filePath.endsWith('.html')) {
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
    }
  }
}));

// Debug middleware to log all requests (can be removed in production)
app.use((req, res, next) => {
  // Log all requests, not just admin-related ones
  console.log(`📍 Request: ${req.method} ${req.path}`);
  console.log(`   Referer: ${req.get('Referer') || 'direct'}`);
  console.log(`   Accept: ${req.get('Accept') || 'none'}`);
  console.log(`   User-Agent: ${req.get('User-Agent')?.substring(0, 50) || 'none'}...`);
  console.log('---');
  next();
});

// Special handler to ensure JS files are served with correct content-type
app.get('/js/*.js', (req, res, next) => {
  console.log('🔧 Explicit JS handler for:', req.path);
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

// ── Clean URL Routes (without .html) ──────────────────────────────────────────
// Portal routes
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Admin dashboard routes - handle both /admin and /admin/
app.get('/admin', (req, res) => {
  console.log('📍 Serving admin dashboard for:', req.path);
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
  console.log('📍 Serving admin dashboard for:', req.path);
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
  console.log('📍 Serving emergency admin page');
  res.sendFile(path.join(__dirname, 'public', 'admin-simple.html'));
});

app.get('/admin/login', async (req, res) => {
  try {
    console.log('📍 Admin login page requested');
    console.log('Request headers:', {
      userAgent: req.headers['user-agent'],
      origin: req.headers.origin,
      referer: req.headers.referer
    });
    
    // Ensure database is initialized before serving the page
    await ensureDbInitialized();
    console.log('✅ Database verified for admin login page');
    
    const filePath = path.join(__dirname, 'public', 'admin', 'login.html');
    console.log('📄 Serving file:', filePath);
    
    // Check if file exists
    const fs = require('fs');
    if (!fs.existsSync(filePath)) {
      console.error('❌ Admin login file not found:', filePath);
      return res.status(404).send(`
        <h1>Admin Login Page Not Found</h1>
        <p>The admin login page could not be found.</p>
        <p>Expected location: ${filePath}</p>
        <a href="/login">← Go to Staff Login</a>
      `);
    }
    
    res.sendFile(filePath);
    console.log('✅ Admin login page served successfully');
    
  } catch (error) {
    console.error('❌ Error serving admin login page:', error);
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
          <h1>🔧 Admin Login - Temporary Service Issue</h1>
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
            // Auto-retry after 5 seconds
            setTimeout(() => {
              console.log('Auto-retrying admin login page...');
              window.location.reload();
            }, 5000);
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

// SPA fallback — serve index for any non-API route (but not admin routes)
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api') && !req.path.startsWith('/admin')) {
    console.log('📍 Fallback route serving index.html for:', req.path);
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  } else {
    // If it's an admin route that didn't match, send 404
    console.log('❌ Unmatched route:', req.path);
    res.status(404).send('Page not found');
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
