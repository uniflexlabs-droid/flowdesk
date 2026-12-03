import { createHash, randomUUID } from "node:crypto"

import { afterAll, describe, expect, it, vi } from "vitest"

// The rate-limit sweep (F-01 from U04) against DEV, with run-unique keys.

vi.mock("server-only", () => ({}))

// Deletes with the secret key: only against the test project (§5.4).
if (!process.env.TEST_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL !== process.env.TEST_SUPABASE_URL) {
  throw new Error("Refusing to run: NEXT_PUBLIC_SUPABASE_URL must equal TEST_SUPABASE_URL")
}

const { createAdminClient } = await import("@/lib/admin")
const { sweepRateLimits } = await import("@/lib/jobs/sweep-rate-limits")

const runId = randomUUID()
const key = (label: string) => createHash("sha256").update(`u05-sweep:${runId}:${label}`).digest("hex")
const oldKey = key("old")
const freshKey = key("fresh")
const edgeKey = key("edge")

afterAll(async () => {
  await createAdminClient().from("rate_limits").delete().in("key", [oldKey, freshKey, edgeKey])
})

describe("sweepRateLimits", () => {
  it("deletes windows that started more than a day ago and keeps the rest", async () => {
    const admin = createAdminClient()
    const now = new Date()
    const at = (ms: number) => new Date(now.getTime() - ms).toISOString()
    const { error } = await admin.from("rate_limits").insert([
      { key: oldKey, window_start: at(2 * 86_400_000), hits: 3 },
      { key: edgeKey, window_start: at(86_400_000 - 60_000), hits: 1 },
      { key: freshKey, window_start: at(0), hits: 1 },
    ])
    expect(error).toBeNull()

    const deleted = await sweepRateLimits(now)
    expect(deleted).toBeGreaterThanOrEqual(1)

    const { data } = await admin.from("rate_limits").select("key").in("key", [oldKey, freshKey, edgeKey])
    expect(data?.map((row) => row.key).sort()).toEqual([edgeKey, freshKey].sort())
  })
})
