import { describe, expect, it } from "vitest"

import { settingsLandingSlug, visibleSettingsSections } from "./sections"
import { timeZoneLabel, timeZoneOptions } from "./time-zones"

const slugs = (input: Parameters<typeof visibleSettingsSections>[0]) =>
  visibleSettingsSections(input).map((section) => section.slug)

describe("visibleSettingsSections", () => {
  it("gives the Owner of a Business workspace every section", () => {
    expect(slugs({ role: "owner", kind: "business" })).toEqual([
      "workspace", "business", "payments", "documents", "portal", "team", "plan", "data",
    ])
  })

  it("gives Admins every section but Data and privacy (U12d: deleting is the Owner's)", () => {
    expect(slugs({ role: "admin", kind: "business" })).toEqual(["workspace", "business", "payments", "documents", "portal", "team", "plan"])
  })

  it("leaves Team out of a Freelancer workspace", () => {
    expect(slugs({ role: "owner", kind: "freelancer" })).toEqual(["workspace", "business", "payments", "documents", "portal", "plan", "data"])
  })

  it("gives a Member only the team list (U12-AC-03)", () => {
    expect(slugs({ role: "member", kind: "business" })).toEqual(["team"])
    expect(slugs({ role: "client", kind: "business" })).toEqual([])
  })
})

describe("settingsLandingSlug", () => {
  it("sends managers to Workspace and nobody else anywhere", () => {
    expect(settingsLandingSlug("owner")).toBe("workspace")
    expect(settingsLandingSlug("admin")).toBe("workspace")
    expect(settingsLandingSlug("member")).toBeNull()
    expect(settingsLandingSlug("client")).toBeNull()
  })
})

describe("timeZoneOptions", () => {
  it("uses current spellings, keeps Asia/Kolkata and the saved zone, and sorts", () => {
    const options = timeZoneOptions("Europe/Lisbon", ["Asia/Calcutta", "Europe/Kiev", "America/New_York"])
    expect(options).toEqual(["America/New_York", "Asia/Kolkata", "Europe/Kyiv", "Europe/Lisbon"])
  })

  it("lists the runtime's zones by default", () => {
    expect(timeZoneOptions("Asia/Kolkata").length).toBeGreaterThan(100)
  })
})

describe("timeZoneLabel", () => {
  it("adds the UTC offset", () => {
    const jan = new Date("2027-01-15T12:00:00Z")
    expect(timeZoneLabel("Asia/Kolkata", jan)).toBe("Asia/Kolkata (UTC+05:30)")
    expect(timeZoneLabel("Europe/London", jan)).toBe("Europe/London (UTC+00:00)")
  })

  it("falls back to the name for an unknown zone", () => {
    expect(timeZoneLabel("Not/AZone", new Date())).toBe("Not/AZone")
  })
})
