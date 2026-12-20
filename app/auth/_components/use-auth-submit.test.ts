import { notFound, redirect } from "next/navigation"
import { describe, expect, it } from "vitest"

import { isNavigationError } from "./use-auth-submit"

function thrownBy(fn: () => unknown): unknown {
  try {
    fn()
  } catch (error) {
    return error
  }
  throw new Error("expected a throw")
}

describe("isNavigationError", () => {
  it("is true for Next's redirect and notFound errors, so a redirecting action shows no banner", () => {
    expect(isNavigationError(thrownBy(() => redirect("/w/acme/dashboard")))).toBe(true)
    expect(isNavigationError(thrownBy(() => notFound()))).toBe(true)
  })

  it("is false for real failures", () => {
    expect(isNavigationError(new TypeError("Failed to fetch"))).toBe(false)
    expect(isNavigationError(new Error("boom"))).toBe(false)
    expect(isNavigationError(undefined)).toBe(false)
  })
})
