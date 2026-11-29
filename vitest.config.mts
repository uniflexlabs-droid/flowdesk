import { fileURLToPath } from "node:url"

import { config as loadEnv } from "dotenv"
import { defineConfig } from "vitest/config"

// Cross-tenant tests (tests/rls) need the public Supabase URL and key from
// .env.local and the test users from .env.test.local. Unit tests ignore them.
// Missing files are not an error here; tests/rls/helpers.ts reports what is missing.
loadEnv({ path: [".env.local", ".env.test.local"], quiet: true })

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**"],
    // tests/rls talks to the hosted dev project; unit tests finish well inside this.
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
})
