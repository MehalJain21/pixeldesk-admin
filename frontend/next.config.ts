import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This connects Tailwind CSS to Next.js. Do not remove it.
  turbopack: {
    rules: {
      "*.css": {
        as: "*.css",
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },

  // Moves the Next.js dev badge, so it does not cover the Logout button
  devIndicators: { position: "bottom-right" },
};

export default nextConfig;