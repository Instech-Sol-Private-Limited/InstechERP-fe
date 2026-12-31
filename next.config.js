/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5010/api',
  },
  // Browsers keep the pictures and 3D files of the avatars for a week, so they are not asked for on every visit.
  // Links in older notifications.
  redirects: async () => [{ source: '/soldiers', destination: '/avatars', permanent: false }],
  headers: async () => [{ source: '/avatar-kit/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] }],
};

module.exports = nextConfig;
