import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const { AUTH_LIMITS, clientIp } = await import("@/lib/auth/rate-limits")

describe("clientIp", () => {
  it("takes the first x-forwarded-for address", () => {
    expect(clientIp("203.0.113.7, 10.0.0.1", null)).toBe("203.0.113.7")
  })

  it("falls back to x-real-ip, then null", () => {
    expect(clientIp(null, " 198.51.100.2 ")).toBe("198.51.100.2")
    expect(clientIp(" ", null)).toBeNull()
    expect(clientIp(null, null)).toBeNull()
  })
})

describe("AUTH_LIMITS", () => {
  it("allows 5 emails per address and 10 code attempts per 15 minutes (PG-01 §9)", () => {
    expect(AUTH_LIMITS.send.email).toMatchObject({ windowSeconds: 900, maxHits: 5 })
    expect(AUTH_LIMITS.code.email).toMatchObject({ windowSeconds: 900, maxHits: 10 })
  })

  it("allows 10 password sign-ins per address and 30 per IP per 15 minutes (PG-02 §9)", () => {
    expect(AUTH_LIMITS.signin.email).toMatchObject({ windowSeconds: 900, maxHits: 10 })
    expect(AUTH_LIMITS.signin.ip).toMatchObject({ windowSeconds: 900, maxHits: 30 })
  })
})
