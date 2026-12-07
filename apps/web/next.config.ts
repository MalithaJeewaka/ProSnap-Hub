import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@lumi/shared"],
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "date-fns"],
  },
};

export default nextConfig;
