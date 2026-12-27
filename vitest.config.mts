import { fileURLToPath } from "node:url"

import react from "@vitejs/plugin-react"
import { config as loadEnv } from "dotenv"
import { defineConfig } from "vitest/config"

// Database and integration tests need the public Supabase URL and key from
// .env.local and the test users from .env.test.local. Unit and component tests
// ignore them. Missing files are not an error here; tests/rls/helpers.ts
// reports what is missing.
loadEnv({ path: [".env.local", ".env.test.local"], quiet: true })

const alias = { "@": fileURLToPath(new URL(".", import.meta.url)) }
const ignored = ["node_modules/**", ".next/**", "tests/e2e/**", "tests/lint/fixtures/**"]

// Four layers (mvp-plan §5.1), picked with --project in package.json scripts.
export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          environment: "node",
          include: ["**/*.test.ts"],
          exclude: [...ignored, "tests/rls/**", "**/*.int.test.ts"],
          // The boundary lint test runs ESLint over the fixtures.
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
      {
        plugins: [react()],
        resolve: { alias },
        test: {
          name: "component",
          environment: "jsdom",
          include: ["**/*.test.tsx"],
          exclude: ignored,
        },
      },
      {
        resolve: { alias },
        test: {
          name: "db",
          environment: "node",
          include: ["tests/rls/**/*.test.ts"],
          // Talks to the hosted DEV project (A-16). Files run one at a time:
          // Auth smooths sign-ins per IP to a few per second, and every file
          // signs in fresh actors, so parallel files starve each other.
          // signInWithRetry absorbs what's left; the timeouts leave room for it.
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 90_000,
        },
      },
      {
        resolve: { alias },
        test: {
          name: "int",
          environment: "node",
          include: ["modules/*/application/**/*.int.test.ts", "modules/*/jobs/**/*.int.test.ts", "lib/**/*.int.test.ts"],
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
})
