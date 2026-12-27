import { describe, expect, it } from "vitest"

import { NOTICES, isNoticeKey, noticeTone, withNotice } from "./notices"

describe("notices", () => {
  it("has the PG-02 §4 no-access copy, in the info tone", () => {
    expect(NOTICES["no-access"]).toBe("You don't have access to that page")
    expect(noticeTone("no-access")).toBe("info")
  })

  it("shows the Account notices that need another step as info (U12e)", () => {
    for (const key of ["email-change-half", "google-mismatch", "google-link-failed"] as const) {
      expect(noticeTone(key)).toBe("info")
    }
  })

  it("keeps every other notice a success", () => {
    const info = new Set(["no-access", "email-change-half", "google-mismatch", "google-link-failed"])
    for (const key of Object.keys(NOTICES)) {
      if (!info.has(key) && isNoticeKey(key)) expect(noticeTone(key)).toBe("success")
    }
  })

  it("adds the notice and keeps the query and hash", () => {
    expect(withNotice("/w/acme/dashboard?tab=a#x", "no-access")).toBe("/w/acme/dashboard?tab=a&notice=no-access#x")
  })
})
