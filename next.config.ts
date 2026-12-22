import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The day 5 check: a phone on the same Wi-Fi opens the dev server by the laptop's private address.
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*"],
  // No Next.js badge on the phones during the demo.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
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
