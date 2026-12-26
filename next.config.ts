import type { NextConfig } from 'next';

/**
 * Typed mirror of next.config.mjs.
 *
 * Next.js 14 resolves next.config.mjs and ignores this file; keep both in sync
 * until the project upgrades to Next.js 15+, which loads next.config.ts
 * natively (at which point the .mjs file can be deleted).
 */
const nextConfig: NextConfig = {
  experimental: { typedRoutes: false },
  images: { remotePatterns: [{ protocol: 'http', hostname: 'localhost' }] },
  output: 'standalone',
};

export default nextConfig;
