import { createHash, randomUUID } from "node:crypto"

import { afterAll, describe, expect, it } from "vitest"

import { adminClient, anonymousClient } from "../fixtures/factories"
import { signInTestUser } from "./helpers"

// U04-AC-02: rate_limit_hit allows max_hits calls in a window and refuses the
// next. Keys are unique per run and deleted afterwards.

const keys: string[] = []
function newKey(): string {
  const key = createHash("sha256").update(`u04-test:${randomUUID()}`).digest("hex")
  keys.push(key)
  return key
}

async function hit(key: string, windowSeconds: number, maxHits: number) {
  const { data, error } = await adminClient().rpc("rate_limit_hit", {
    p_key: key,
    p_window_seconds: windowSeconds,
    p_max_hits: maxHits,
  })
  if (error) throw new Error(`rate_limit_hit failed: ${error.code} ${error.message}`)
  return data
}

afterAll(async () => {
  if (keys.length === 0) return
  const { error } = await adminClient().from("rate_limits").delete().in("key", keys)
  if (error) throw new Error(`Could not delete test rate limit rows: ${error.code}`)
})

describe("rate_limit_hit", () => {
  it("allows max_hits calls in a window and refuses the next", async () => {
    const key = newKey()
    const results: boolean[] = []
    for (let i = 0; i < 4; i++) results.push(await hit(key, 60, 3))
    expect(results).toEqual([true, true, true, false])
    // Still refused while the window lasts.
    expect(await hit(key, 60, 3)).toBe(false)
  })

  it("allows again once the window has passed", async () => {
    const key = newKey()
    expect(await hit(key, 1, 1)).toBe(true)
    expect(await hit(key, 1, 1)).toBe(false)
    await new Promise((resolve) => setTimeout(resolve, 1_200))
    expect(await hit(key, 1, 1)).toBe(true)
    expect(await hit(key, 1, 1)).toBe(false)
  })

  it("keeps keys apart", async () => {
    const first = newKey()
    const second = newKey()
    expect(await hit(first, 60, 1)).toBe(true)
    expect(await hit(first, 60, 1)).toBe(false)
    expect(await hit(second, 60, 1)).toBe(true)
  })

  it("never lets concurrent hits share the last slot", async () => {
    const key = newKey()
    const results = await Promise.all(Array.from({ length: 6 }, () => hit(key, 60, 2)))
    expect(results.filter(Boolean)).toHaveLength(2)
  })

  it.each([
    ["a raw subject as key", "asha@example.com", 60, 3],
    ["an upper-case digest", "A".repeat(64), 60, 3],
    ["a zero window", "a".repeat(64), 0, 3],
    ["a window over a day", "a".repeat(64), 86_401, 3],
    ["zero max hits", "a".repeat(64), 60, 0],
  ])("refuses %s", async (_case, key, windowSeconds, maxHits) => {
    const { data, error } = await adminClient().rpc("rate_limit_hit", {
      p_key: key,
      p_window_seconds: windowSeconds,
      p_max_hits: maxHits,
    })
    expect(data).toBeNull()
    expect(error?.code).toBe("22023")
  })

  it("can't be called anonymously", async () => {
    const { data, error } = await anonymousClient().rpc("rate_limit_hit", {
      p_key: newKey(),
      p_window_seconds: 60,
      p_max_hits: 3,
    })
    expect(data).toBeNull()
    expect(error?.code).toBe("42501")
  })

  it("can't be called by a signed-in user", async () => {
    const user = await signInTestUser("A")
    const { data, error } = await user.client.rpc("rate_limit_hit", {
      p_key: newKey(),
      p_window_seconds: 60,
      p_max_hits: 3,
    })
    expect(data).toBeNull()
    expect(error?.code).toBe("42501")
  })
})

describe("rate_limits table", () => {
  it("is closed to anonymous and signed-in users", async () => {
    const user = await signInTestUser("A")
    for (const client of [anonymousClient(), user.client]) {
      const read = await client.from("rate_limits").select("key").limit(1)
      expect(read.error?.code).toBe("42501")
      const write = await client.from("rate_limits").insert({ key: "b".repeat(64) })
      expect(write.error?.code).toBe("42501")
    }
  })
})
