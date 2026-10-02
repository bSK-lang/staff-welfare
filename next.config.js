const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Resolve @/ to the repo root so imports like @/src/lib/api work
  webpack(config) {
    config.resolve.alias['@'] = path.resolve(__dirname);
    return config;
  },

  // During development, proxy /api/* to the Express server on port 3000
  async rewrites() {
    if (process.env.NODE_ENV !== 'development') return [];
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:3000/api/:path*',
      },
    ];
  },

  images: {
    domains: ['rmustaffwelfarefund.com', 'www.rmustaffwelfarefund.com'],
  },
};

module.exports = nextConfig;
