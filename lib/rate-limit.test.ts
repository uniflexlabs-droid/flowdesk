import { createHash } from "node:crypto"

import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const rpc = vi.fn()
vi.mock("@/lib/admin", () => ({ createAdminClient: () => ({ rpc }) }))

const { rateLimit, rateLimitKey } = await import("@/lib/rate-limit")

const OPTIONS = { windowSeconds: 60, maxHits: 5 }

afterEach(() => {
  rpc.mockReset()
})

describe("rateLimitKey", () => {
  it("is the SHA-256 hex of name:subject", () => {
    const expected = createHash("sha256").update("auth_reset:asha@example.com").digest("hex")
    expect(rateLimitKey("auth_reset", "asha@example.com")).toBe(expected)
    expect(expected).toMatch(/^[0-9a-f]{64}$/)
  })

  it("differs per limit name for the same subject", () => {
    expect(rateLimitKey("auth_reset", "x")).not.toBe(rateLimitKey("invite_send", "x"))
  })
})

describe("rateLimit", () => {
  it("sends only the hashed key, never the raw subject", async () => {
    rpc.mockResolvedValue({ data: true, error: null })
    await rateLimit("auth_reset", "asha@example.com", OPTIONS, "req-12345678")

    expect(rpc).toHaveBeenCalledWith("rate_limit_hit", {
      p_key: rateLimitKey("auth_reset", "asha@example.com"),
      p_window_seconds: 60,
      p_max_hits: 5,
    })
    expect(JSON.stringify(rpc.mock.calls)).not.toContain("asha@example.com")
  })

  it("returns ok when the hit is allowed", async () => {
    rpc.mockResolvedValue({ data: true, error: null })
    expect(await rateLimit("auth_reset", "s", OPTIONS, "req-12345678")).toEqual({ ok: true, data: undefined })
  })

  it("returns RATE_LIMITED when the hit is refused", async () => {
    rpc.mockResolvedValue({ data: false, error: null })
    const result = await rateLimit("auth_reset", "s", OPTIONS, "req-12345678")
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.code).toBe("RATE_LIMITED")
      expect(result.error.requestId).toBe("req-12345678")
    }
  })

  it("throws when the database call fails", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "57014", message: "timeout" } })
    await expect(rateLimit("auth_reset", "s", OPTIONS, "req-12345678")).rejects.toThrow(/rate_limit_hit failed/)
  })

  it.each([
    ["Auth-Reset", OPTIONS],
    ["auth_reset", { windowSeconds: 0, maxHits: 5 }],
    ["auth_reset", { windowSeconds: 86_401, maxHits: 5 }],
    ["auth_reset", { windowSeconds: 1.5, maxHits: 5 }],
    ["auth_reset", { windowSeconds: 60, maxHits: 0 }],
  ])("refuses bad arguments before calling the database (%s, %o)", async (name, options) => {
    await expect(rateLimit(name, "s", options, "req-12345678")).rejects.toThrow()
    expect(rpc).not.toHaveBeenCalled()
  })
})
