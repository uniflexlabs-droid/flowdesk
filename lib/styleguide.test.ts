import { describe, expect, it } from "vitest"

import { isStyleguideEnabled } from "./styleguide"

describe("isStyleguideEnabled", () => {
  it("is on in development and test", () => {
    expect(isStyleguideEnabled("development", false)).toBe(true)
    expect(isStyleguideEnabled("test", false)).toBe(true)
  })

  it("is off in production", () => {
    expect(isStyleguideEnabled("production", false)).toBe(false)
  })

  it("is on in production only with the flag", () => {
    expect(isStyleguideEnabled("production", true)).toBe(true)
  })
})
