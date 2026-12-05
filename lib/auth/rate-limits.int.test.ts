import { randomUUID } from "node:crypto"

import { afterAll, describe, expect, it, vi } from "vitest"

import { adminClient } from "@/tests/fixtures/factories"

// The auth rate limits against DEV's rate_limit_hit (PG-01 §9). Subjects are
// unique per run; their rows are deleted afterwards.

vi.mock("server-only", () => ({}))
vi.mock("@/lib/admin", () => ({ createAdminClient: () => adminClient() }))

const { AUTH_LIMITS, hitAuthLimits } = await import("@/lib/auth/rate-limits")
const { rateLimitKey } = await import("@/lib/rate-limit")

const keys: string[] = []
function subjects(ip: string | null = null) {
  const email = `u07a-${randomUUID()}@example.com`
  for (const limits of Object.values(AUTH_LIMITS)) {
    keys.push(rateLimitKey(limits.email.name, email))
    if (ip) keys.push(rateLimitKey(limits.ip.name, ip))
  }
  return { email, ip }
}

afterAll(async () => {
  const { error } = await adminClient().from("rate_limits").delete().in("key", keys)
  if (error) throw new Error(`Could not delete test rate limit rows: ${error.code}`)
})

describe("hitAuthLimits", () => {
  it("refuses the sixth email send for one address in the window", async () => {
    const who = subjects()
    const results: boolean[] = []
    for (let i = 0; i < 6; i++) results.push(await hitAuthLimits("send", who, "req-u07a-test"))
    expect(results).toEqual([true, true, true, true, true, false])
  })

  it("refuses the eleventh password sign-in for one address in the window (PG-02 §9)", async () => {
    const who = subjects()
    const results: boolean[] = []
    for (let i = 0; i < 11; i++) results.push(await hitAuthLimits("signin", who, "req-u08a-test"))
    expect(results).toEqual([...Array<boolean>(10).fill(true), false])
  })

  it("keeps code attempts separate from sends", async () => {
    const who = subjects()
    for (let i = 0; i < 5; i++) await hitAuthLimits("send", who, "req-u07a-test")
    expect(await hitAuthLimits("code", who, "req-u07a-test")).toBe(true)
  })

  it("refuses an IP past its limit even for a new address", async () => {
    const ip = `test-${randomUUID()}`
    for (let i = 0; i < AUTH_LIMITS.send.ip.maxHits; i++) {
      expect(await hitAuthLimits("send", subjects(ip), "req-u07a-test")).toBe(true)
    }
    expect(await hitAuthLimits("send", subjects(ip), "req-u07a-test")).toBe(false)
  })
})
