import type { NextConfig } from "next";

// Static export: no server, no API, no env vars. Deployable to any static host.
// (Cache Components / Partial Prefetching are not supported with `output: "export"`.)
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  devIndicators: false,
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
