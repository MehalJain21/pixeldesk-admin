import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Moves the Next.js dev badge, so it does not cover the Logout button
  devIndicators: { position: "bottom-right" },
};

export default nextConfig;