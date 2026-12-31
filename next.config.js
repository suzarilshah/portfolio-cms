/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.public.blob.vercel-storage.com' },
      { protocol: 'https', hostname: 'suzarilshah.github.io' },
      { protocol: 'https', hostname: 'images.credly.com' },
    ],
    formats: ['image/avif', 'image/webp'],
    // Upload paths are unique per file, so an optimised copy never goes stale.
    minimumCacheTTL: 60 * 60 * 24 * 31,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
  // Security configurations
  poweredByHeader: false,
  // The share card reads its fonts from disk at run time (lib/share-card.tsx).
  outputFileTracingIncludes: {
    '/opengraph-image': ['./assets/fonts/*.woff'],
  },
  reactStrictMode: true,
  transpilePackages: ['@stackframe/stack'],
  // Compiler optimizations
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn'],
    } : false,
  },
  // Enable gzip compression (automatic in production)
  compress: true,
  // Increase build performance with caching
  cacheMaxMemorySize: 50 * 1024 * 1024, // 50MB
  // Security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            // SAMEORIGIN, so the CMS can preview the live page in an iframe.
            // See lib/security/headers.ts for why that is still safe.
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'X-XSS-Protection',
            // Off: see lib/security/headers.ts.
            value: '0',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
      {
        // Not content-hashed, so a month rather than a year. Files under
        // /_next/static are hashed and Next caches those itself.
        source: '/grid-pattern.svg',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=31536000' },
        ],
      },
      {
        source: '/api/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate, proxy-revalidate',
          },
          {
            key: 'Pragma',
            value: 'no-cache',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
