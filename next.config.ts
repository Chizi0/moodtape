import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a second local dev server (e.g. one with accounts turned off) use its own build folder.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
};

export default nextConfig;
