import { describe, expect, it } from "vitest"

import { NOTICES, isNoticeKey, noticeTone, withNotice } from "./notices"

describe("notices", () => {
  it("has the PG-02 §4 no-access copy, in the info tone", () => {
    expect(NOTICES["no-access"]).toBe("You don't have access to that page")
    expect(noticeTone("no-access")).toBe("info")
  })

  it("keeps every other notice a success", () => {
    for (const key of Object.keys(NOTICES)) {
      if (key !== "no-access" && isNoticeKey(key)) expect(noticeTone(key)).toBe("success")
    }
  })

  it("adds the notice and keeps the query and hash", () => {
    expect(withNotice("/w/acme/dashboard?tab=a#x", "no-access")).toBe("/w/acme/dashboard?tab=a&notice=no-access#x")
  })
})
