import { describe, expect, it } from "vitest"

import { TEAM_SIZE_BANDS, defaultWorkspaceName, hasTeamSize } from "./workspace-setup"

// PG-01 §5 step 3: defaults per workspace type.

describe("defaultWorkspaceName", () => {
  it("is the person's name for a Freelancer", () => {
    expect(defaultWorkspaceName("freelancer", "  Riya Desai ")).toBe("Riya Desai")
  })
  it("is empty for a Business, or before a type is chosen", () => {
    expect(defaultWorkspaceName("business", "Riya Desai")).toBe("")
    expect(defaultWorkspaceName(null, "Riya Desai")).toBe("")
  })
  it("is cut to the 60-character limit", () => {
    expect(defaultWorkspaceName("freelancer", "x".repeat(80))).toHaveLength(60)
  })
})

describe("team size", () => {
  it("is asked of a Business only", () => {
    expect(hasTeamSize("business")).toBe(true)
    expect(hasTeamSize("freelancer")).toBe(false)
    expect(hasTeamSize(null)).toBe(false)
  })
  it("has the five PG-01 bands, matching the database check", () => {
    expect(TEAM_SIZE_BANDS).toEqual(["2-5", "6-10", "11-20", "21-50", "50+"])
  })
})
