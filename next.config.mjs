/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_GIT_SHA: process.env.NEXT_PUBLIC_GIT_SHA || process.env.GITHUB_SHA || 'local',
    NEXT_PUBLIC_DEPLOYED_AT: process.env.NEXT_PUBLIC_DEPLOYED_AT || new Date().toISOString(),
    NEXT_PUBLIC_DEPLOY_ENV: process.env.NEXT_PUBLIC_DEPLOY_ENV || process.env.NODE_ENV || 'production',
  },
  serverExternalPackages: ['@prisma/client', 'prisma'],
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  experimental: {
    optimizePackageImports: [
      'lucide-react',
    ],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  async redirects() {
    return [
      {
        source: '/product/hp-elitebook-830-g7-byzh',
        destination: '/product/hp-elitebook-830-g7-nll4',
        permanent: true,
      },
      {
        source: '/category/laptops-computers',
        destination: '/category/laptop',
        permanent: true,
      },
      {
        source: '/category/laptops',
        destination: '/category/laptop',
        permanent: true,
      },
      {
        source: '/category/cctv-surveillance',
        destination: '/category/cctv-camera',
        permanent: true,
      },
      {
        source: '/category/cctv-cameras',
        destination: '/category/cctv-camera',
        permanent: true,
      },
      {
        source: '/category/networking-accessories',
        destination: '/category/networking-products',
        permanent: true,
      },
      {
        source: '/category/electrical-smart-devices',
        destination: '/category/electrical-products',
        permanent: true,
      },
      {
        source: '/category/computer-accesories',
        destination: '/category/computer-accessories',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
