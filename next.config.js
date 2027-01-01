// For every page: never inside another website, and no address of an open record to other websites.
const SAFE = [
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=()' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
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
  headers: async () => [
    { source: '/:path*', headers: SAFE },
    { source: '/:path*', has: [{ type: 'header', key: 'x-forwarded-proto', value: 'https' }], headers: [{ key: 'Strict-Transport-Security', value: 'max-age=15552000' }] },
    { source: '/card-kit/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] },
  ],
};

module.exports = nextConfig;
