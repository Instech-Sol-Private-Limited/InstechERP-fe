/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5010/api',
  },
  // Older notifications still point at the first names of this page.
  redirects: async () => [
    ...['/soldiers', '/avatars'].map((source) => ({ source, destination: '/cards', permanent: false })),
    // Logins are only made by HR and the Super Admin.
    { source: '/register', destination: '/login', permanent: false },
  ],
  // The files that read a face from a photo are 14 MB, so browsers keep them for a week.
  headers: async () => [{ source: '/card-kit/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] }],
};

module.exports = nextConfig;
