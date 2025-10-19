import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fix workspace root inference warning
  outputFileTracingRoot: __dirname,
  
  experimental: {
    optimizePackageImports: ['react', 'react-dom']
  }
};

export default nextConfig;