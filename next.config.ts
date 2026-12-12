import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only the Docker build sets this; pnpm start (e2e) keeps the regular output.
  output: process.env.BUILD_STANDALONE === '1' ? 'standalone' : undefined,
  images: { unoptimized: true },
  // Required: Tailwind v4 is wired through the Turbopack loader (no postcss config); without it CSS imports fail.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
