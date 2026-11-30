import { afterEach, describe, expect, it, vi } from "vitest"

import { DEFAULT_MESSAGES, ERROR_CODES, appError, isAppError } from "@/lib/errors"
import { err, ok, toInternal } from "@/lib/result"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("errors", () => {
  it("has the nine codes of §2.9, each with default copy", () => {
    expect(ERROR_CODES).toHaveLength(9)
    for (const code of ERROR_CODES) expect(DEFAULT_MESSAGES[code].length).toBeGreaterThan(0)
  })

  it("builds an AppError with default or custom copy and field errors", () => {
    expect(appError("FORBIDDEN", "req-12345678")).toEqual({
      code: "FORBIDDEN",
      message: "You don't have access to do that.",
      requestId: "req-12345678",
    })
    expect(appError("VALIDATION", "req-12345678", { message: "Check the GSTIN", fieldErrors: { gstin: ["Bad"] } })).toEqual({
      code: "VALIDATION",
      message: "Check the GSTIN",
      fieldErrors: { gstin: ["Bad"] },
      requestId: "req-12345678",
    })
  })

  it("recognises an AppError", () => {
    expect(isAppError(appError("CONFLICT", "r"))).toBe(true)
    expect(isAppError({ code: "OOPS", message: "", requestId: "" })).toBe(false)
    expect(isAppError(new Error("x"))).toBe(false)
    expect(isAppError(null)).toBe(false)
  })
})

describe("Result", () => {
  it("wraps data and errors", () => {
    expect(ok(5)).toEqual({ ok: true, data: 5 })
    expect(ok()).toEqual({ ok: true, data: undefined })
    expect(err("NOT_FOUND", "req-1")).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "We couldn't find that.", requestId: "req-1" },
    })
    const error = appError("RATE_LIMITED", "req-2")
    expect(err(error)).toEqual({ ok: false, error })
  })

  it("toInternal logs the error with its request ID and returns INTERNAL", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    const result = toInternal(new TypeError("boom for owner@studio.in"), "req-abc", "invoices.issue")

    expect(result).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: "Something went wrong on our side. Try again.", requestId: "req-abc" },
    })
    expect(spy).toHaveBeenCalledTimes(1)
    const line = JSON.parse(String(spy.mock.calls[0]?.[0]))
    expect(line).toMatchObject({
      level: "error",
      event: "unexpected_error",
      requestId: "req-abc",
      context: "invoices.issue",
      errorName: "TypeError",
    })
    // The email in the message never reaches the log.
    expect(line.errorMessage).not.toContain("owner@studio.in")
  })

  it("toInternal handles thrown non-errors", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect(toInternal("just a string", "req-x", "ctx").error.code).toBe("INTERNAL")
  })
})
