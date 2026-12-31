/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5010/api',
  },
  // Browsers keep the pictures and 3D files of the avatars for a week, so they are not asked for on every visit.
  // Links in older notifications.
  redirects: async () => [{ source: '/soldiers', destination: '/avatars', permanent: false }],
  // Older notifications still point at the first name of this page.
  redirects: async () => [{ source: '/avatars', destination: '/cards', permanent: false }],
};

module.exports = nextConfig;
