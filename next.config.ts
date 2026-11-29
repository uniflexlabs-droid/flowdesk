import type { NextConfig } from "next";

import { assertEnv } from "./lib/env";

// `next dev` and `next build` stop here, naming any missing variable (U01-AC-03).
assertEnv();

const nextConfig: NextConfig = {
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
