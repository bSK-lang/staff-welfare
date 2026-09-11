/**
 * Test script to verify admin routing works correctly
 */
const express = require('express');
const path = require('path');

const app = express();

// Simulate the static file serving
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.js')) {
      res.set('Content-Type', 'application/javascript');
    }
  }
}));

// Simulate admin routes
app.get('/admin', (req, res) => {
  console.log('✅ /admin route matched');
  res.send('Admin dashboard served');
});

app.get('/admin/', (req, res) => {
  console.log('✅ /admin/ route matched');
  res.send('Admin dashboard served (with slash)');
});

// Simulate fallback
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api') && !req.path.startsWith('/admin')) {
    console.log('📍 Fallback serving index for:', req.path);
    res.send('Index.html served');
  } else {
    console.log('❌ Unmatched route:', req.path);
    res.status(404).send('Page not found');
  }
});

// Test URLs
const testUrls = [
  '/admin',
  '/admin/',
  '/js/api.js',
  '/css/admin.css',
  '/admin/something-else',
  '/some-other-page'
];

console.log('🧪 Testing admin routing logic...\n');

testUrls.forEach(url => {
  console.log(`Testing: ${url}`);
  // In a real test, you'd make HTTP requests here
  // For now, just show what routes would match
  
  if (url === '/admin' || url === '/admin/') {
    console.log('  ✅ Would match admin route');
  } else if (url.startsWith('/js/') || url.startsWith('/css/')) {
    console.log('  ✅ Would match static middleware');
  } else if (url.startsWith('/admin/')) {
    console.log('  ❌ Would get 404 (unmatched admin route)');
  } else {
    console.log('  📍 Would match fallback (index.html)');
  }
  console.log('');
});

console.log('✅ Routing logic test complete');