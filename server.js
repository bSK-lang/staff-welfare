require('dotenv').config();
const express   = require('express');
const cors      = require('cors');
const helmet    = require('helmet');
const rateLimit = require('express-rate-limit');
const path      = require('path');

const { initializeDatabase, usePostgres } = require('./database/db-adapter');

console.log(`\n📊 Using database: ${usePostgres ? 'PostgreSQL' : 'SQLite'}`);

// ── Init DB (async) ───────────────────────────────────────────────────────────
let dbInitialized = false;
let dbInitPromise = null;

async function ensureDbInitialized() {
  if (dbInitialized) return;
  
  if (!dbInitPromise) {
    console.log('🔄 Initializing database...');
    dbInitPromise = initializeDatabase().then(() => {
      dbInitialized = true;
      console.log('✅ Database ready');
    }).catch(err => {
      console.error('❌ Database initialization failed:', err);
      dbInitPromise = null; // Allow retry
      throw err;
    });
  }
  
  return dbInitPromise;
}

// Start database initialization immediately (don't wait for first request)
ensureDbInitialized().catch(err => {
  console.error('Failed to initialize database on startup:', err);
});

const app = express();

// Middleware to ensure DB is ready before handling requests
app.use(async (req, res, next) => {
  try {
    await ensureDbInitialized();
    next();
  } catch (error) {
    console.error('Database initialization error:', error);
    res.status(503).json({ error: 'Service temporarily unavailable. Please try again.' });
  }
});

// ── Security middleware ───────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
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
app.use('/api/auth',          authLimiter, require('./routes/auth'));
app.use('/api/profile',       require('./routes/profile'));
app.use('/api/contributions', require('./routes/contributions'));
app.use('/api/loans',         require('./routes/loans'));
app.use('/api/benefits',      require('./routes/benefits'));
app.use('/api/overheads',     require('./routes/overheads'));
app.use('/api/ledger',        require('./routes/ledger'));
app.use('/api/admin',         require('./routes/admin'));
app.use('/api/historical',    require('./routes/historical-import'));
app.use('/api/applications',  require('./routes/applications'));

// ── Serve Static Frontend ─────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// Health check endpoint for debugging
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: usePostgres ? 'PostgreSQL' : 'SQLite',
    dbInitialized: dbInitialized,
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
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

app.get('/resources', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'resources.html'));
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
  console.error('Global error handler:', {
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method
  });
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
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
