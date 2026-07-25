/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['better-sqlite3'],
    outputFileTracingIncludes: {
      '/**': ['./data/**', './db/schema.sql'],
    },
  },
};

module.exports = nextConfig;
