import { defineConfig, devices } from "@playwright/test"

// End-to-end tests (mvp-plan §5.1, §5.5). The app runs as a production build
// against the hosted DEV project (A-16); `next start` loads .env.local. Jobs
// (email) run on a local Inngest dev server started alongside it.
const port = 3100
const baseURL = `http://localhost:${port}`

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // Critical journeys also run at 360 × 800 (§5.5).
    { name: "phone", use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 800 } } },
  ],
  webServer: [
    {
      command: `pnpm build && pnpm start --port ${port}`,
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        // The gallery 404s in production builds; the test server opens it (lib/styleguide.ts).
        STYLEGUIDE_ENABLED: "true",
        // Jobs run on the Inngest dev server below, and email lands in the
        // capture outbox (tests/.outbox), as under `pnpm dev` (U11b, founder).
        INNGEST_DEV: "1",
        EMAIL_TRANSPORT: "capture",
      },
    },
    {
      // Same pinned CLI as `pnpm dev`, pointed at the test server.
      command: `pnpm dlx --allow-build=inngest-cli inngest-cli@1.53.0 dev --no-discovery -u ${baseURL}/api/inngest`,
      url: "http://localhost:8288",
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      // Its log prints every event in full (addresses, invite links): keep it out of test output.
      stdout: "ignore",
      stderr: "ignore",
    },
  ],
})
