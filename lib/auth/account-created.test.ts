import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }))
vi.mock("@/lib/request-id.server", () => ({ getRequestId: vi.fn(async () => "req-1") }))

const { isFirstSignIn, signUpMethod } = await import("@/lib/auth/account-created")

describe("signUpMethod", () => {
  it("prefers the method saved at sign-up", () => {
    expect(signUpMethod({ signup_method: "link" }, "password")).toBe("link")
  })

  it("falls back when nothing valid was saved (Google, edited metadata)", () => {
    expect(signUpMethod({ full_name: "Priya" }, "google")).toBe("google")
    expect(signUpMethod({ signup_method: "owner" }, "password")).toBe("password")
    expect(signUpMethod(undefined, "password")).toBe("password")
  })
})

describe("isFirstSignIn", () => {
  it("is true when the sign-in confirmed the account", () => {
    expect(
      isFirstSignIn({ email_confirmed_at: "2026-12-05T10:00:00Z", last_sign_in_at: "2026-12-05T10:00:01Z" }),
    ).toBe(true)
  })

  it("is false for a later sign-in", () => {
    expect(
      isFirstSignIn({ email_confirmed_at: "2026-12-01T10:00:00Z", last_sign_in_at: "2026-12-05T10:00:00Z" }),
    ).toBe(false)
  })

  it("is false without both timestamps", () => {
    expect(isFirstSignIn({ email_confirmed_at: undefined, last_sign_in_at: "2026-12-05T10:00:00Z" })).toBe(false)
    expect(isFirstSignIn({ email_confirmed_at: "2026-12-05T10:00:00Z", last_sign_in_at: undefined })).toBe(false)
  })
})
