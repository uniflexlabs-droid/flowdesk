import { describe, expect, it } from "vitest"

import { safeNext } from "./redirect"

describe("safeNext", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/invoices/42?tab=items#total", "/invoices/42?tab=items#total"],
    ["  /tasks  ", "/tasks"],
    ["/authors", "/authors"], // only the /auth segment is blocked
  ])("keeps same-origin path %j", (input, expected) => {
    expect(safeNext(input)).toBe(expected)
  })

  it.each([
    "//evil.com",
    "/\\evil.com",
    "https://evil.com",
    "http://evil.com/dashboard",
    "javascript:alert(1)",
    "evil.com",
    "dashboard",
    "/\t/evil.com",
    "/\n/evil.com",
    "/%5Cevil.com\\",
    "\\\\evil.com",
  ])("rejects %j", (input) => {
    expect(safeNext(input)).toBe("/dashboard")
  })

  it.each(["/auth/login", "/auth", "/auth/confirm?token_hash=x", "/tasks/../auth/login"])(
    "never returns an /auth path: %j",
    (input) => {
      expect(safeNext(input)).toBe("/dashboard")
    }
  )

  it("falls back for missing or non-string values", () => {
    expect(safeNext(undefined)).toBe("/dashboard")
    expect(safeNext(null)).toBe("/dashboard")
    expect(safeNext(42)).toBe("/dashboard")
    expect(safeNext("")).toBe("/dashboard")
  })

  it("uses a custom fallback", () => {
    expect(safeNext("//evil.com", "/onboarding")).toBe("/onboarding")
  })
})
