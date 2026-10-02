const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Export as fully static files into the 'out/' directory.
  // Express serves these files at runtime — no Next.js server needed.
  // All pages in this project are static or use client-side data fetching,
  // so a static export is the right fit.
  output: 'export',
  distDir: 'out',

  // Resolve @/ to the repo root
  webpack(config) {
    config.resolve.alias['@'] = path.resolve(__dirname);
    return config;
  },

  // During development, /api/* is proxied via the dev server manually.
  // No rewrites needed — static export ignores them anyway.

  images: {
    // Static export requires unoptimized images (no Next.js image server)
    unoptimized: true,
  },
};

module.exports = nextConfig;
