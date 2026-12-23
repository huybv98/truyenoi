import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The shared package ships TypeScript source; it has no build step.
  transpilePackages: ['@truyenoi/api'],
  // Only the Docker build sets this; pnpm start (e2e) keeps the regular output.
  output: process.env.BUILD_STANDALONE === '1' ? 'standalone' : undefined,
  // pnpm keeps the real packages in the root node_modules, outside this folder.
  outputFileTracingRoot: process.env.BUILD_STANDALONE === '1' ? path.join(import.meta.dirname, '../..') : undefined,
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
