/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'drive.google.com',
        port: '',
        pathname: '/uc/**',
      },
      {
        protocol: 'https',
        hostname: 'hrdcorp.gov.my',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
        port: '',
        pathname: '/**',
      }
    ],
  },
  async headers() {
    return [
      {
        // Ensure CDN/browser caches key HTML vs Markdown by Accept.
        source: '/:path*',
        headers: [{ key: 'Vary', value: 'Accept' }],
      },
    ];
  },
}

module.exports = nextConfig