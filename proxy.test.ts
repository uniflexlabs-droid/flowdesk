import { describe, expect, it, vi } from "vitest"

// The proxy (session refresh and route rules) runs on pages, not on the
// Inngest route, which Inngest calls with signed requests and no session (U05).

vi.mock("@/lib/middleware", () => ({ updateSession: vi.fn() }))

const { config } = await import("./proxy")

const matches = (path: string) => config.matcher.some((pattern) => new RegExp(`^${pattern}$`).test(path))

describe("proxy matcher", () => {
  it.each(["/api/inngest", "/api/inngest/"])("skips %s", (path) => {
    expect(matches(path)).toBe(false)
  })

  it.each(["/dashboard", "/auth/login", "/api/inngestion", "/api/files/1", "/w/meraki/projects"])("runs on %s", (path) => {
    expect(matches(path)).toBe(true)
  })

  it("still skips Next internals and images", () => {
    expect(matches("/_next/static/chunk.js")).toBe(false)
    expect(matches("/brand/logo.svg")).toBe(false)
  })
})
