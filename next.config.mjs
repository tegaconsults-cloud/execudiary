/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { typedRoutes: false },
  images: { remotePatterns: [{ protocol: 'http', hostname: 'localhost' }] },
  output: 'standalone',
};

export default nextConfig;
