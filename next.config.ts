import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Lets a second copy (for example a test run) build beside the normal one.
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
