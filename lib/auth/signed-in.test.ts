import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const { track } = vi.hoisted(() => ({ track: vi.fn() }))
vi.mock("@/lib/analytics", () => ({ track }))
vi.mock("@/lib/request-id.server", () => ({ getRequestId: vi.fn(async () => "req-1") }))

const { signInEvent, trackSignIn } = await import("@/lib/auth/signed-in")

const later = {
  email_confirmed_at: "2026-12-01T10:00:00Z",
  last_sign_in_at: "2026-12-05T10:00:00Z",
  user_metadata: {},
}
const first = {
  email_confirmed_at: "2026-12-05T10:00:00Z",
  last_sign_in_at: "2026-12-05T10:00:02Z",
  user_metadata: { signup_method: "link" },
}

function clientFor(user: object | null) {
  return { auth: { getUser: vi.fn(async () => ({ data: { user }, error: null })) } } as never
}

beforeEach(() => track.mockClear())

describe("signInEvent", () => {
  it("is signed_in with the method for a returning user", () => {
    expect(signInEvent(later, "password")).toEqual({ event: "signed_in", method: "password" })
  })

  it("is account_created, not signed_in, for the sign-in that confirmed the account", () => {
    expect(signInEvent(first, "link")).toEqual({ event: "account_created", method: "link" })
  })
})

describe("trackSignIn", () => {
  it("sends signed_in with the user ID and method only", async () => {
    await trackSignIn(clientFor({ id: "user-1", email: "a@example.com", ...later }), "google")
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith("signed_in", { userId: "user-1", method: "google", requestId: "req-1" })
  })

  it("sends one event for a first sign-in", async () => {
    await trackSignIn(clientFor({ id: "user-2", ...first }), "link")
    expect(track).toHaveBeenCalledTimes(1)
    expect(track.mock.calls[0]?.[0]).toBe("account_created")
  })

  it("sends nothing without a user", async () => {
    await trackSignIn(clientFor(null), "password")
    expect(track).not.toHaveBeenCalled()
  })
})
