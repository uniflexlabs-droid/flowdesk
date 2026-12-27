import { existsSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { NAV_ITEMS, navItemForPath } from "./navigation"
import {
  SETUP_ITEMS,
  setupChecklist,
  showSetupChecklist,
  visibleSetupItems,
  type SetupItem,
  type SetupItemId,
} from "./setup-checklist"

const allBuilt = () => true
const ids = (items: readonly SetupItem[]) => items.map((item) => item.id)

describe("SETUP_ITEMS", () => {
  it("lists the plan's items in order (U09, U11, U12, U13, U21, U23)", () => {
    expect(ids(SETUP_ITEMS)).toEqual([
      "business-details",
      "payment-details",
      "first-client",
      "first-service",
      "first-quotation",
      "invite-team",
    ])
  })

  it("has unique IDs and hrefs", () => {
    expect(new Set(ids(SETUP_ITEMS)).size).toBe(SETUP_ITEMS.length)
    expect(new Set(SETUP_ITEMS.map((item) => item.href)).size).toBe(SETUP_ITEMS.length)
  })

  it("links every available item only to a page that exists (U09-AC-04)", () => {
    // Settings pages exist before the Settings entry in the sidebar (U12), so
    // look for the page itself rather than its sidebar item.
    const studio = join(process.cwd(), "app", "w", "[handle]", "(studio)")
    for (const item of SETUP_ITEMS.filter((i) => i.available)) {
      expect(existsSync(join(studio, ...item.href.split("/").filter(Boolean), "page.tsx")), item.id).toBe(true)
    }
  })

  it("points every item under a sidebar page, so it can link once that page exists", () => {
    for (const item of SETUP_ITEMS) {
      expect(navItemForPath(`/w/acme${item.href}`, "acme", NAV_ITEMS), item.id).not.toBeNull()
    }
  })

  it("shows business details, payment details and Invite your team today, to managers only (U11b, U12b, U12c)", () => {
    const business = ["business-details", "payment-details", "invite-team"]
    expect(ids(visibleSetupItems({ role: "owner", kind: "business" }))).toEqual(business)
    expect(ids(visibleSetupItems({ role: "admin", kind: "business" }))).toEqual(business)
    expect(visibleSetupItems({ role: "member", kind: "business" })).toEqual([])
    expect(ids(visibleSetupItems({ role: "owner", kind: "freelancer" }))).toEqual(["business-details", "payment-details"])
  })
})

describe("visibleSetupItems", () => {
  it("shows every item to Owners and Admins of a Business workspace", () => {
    for (const role of ["owner", "admin"] as const) {
      expect(ids(visibleSetupItems({ role, kind: "business", isAvailable: allBuilt }))).toEqual(ids(SETUP_ITEMS))
    }
  })

  it("leaves Invite your team out of a Freelancer workspace", () => {
    const shown = ids(visibleSetupItems({ role: "owner", kind: "freelancer", isAvailable: allBuilt }))
    expect(shown).not.toContain("invite-team")
    expect(shown).toHaveLength(SETUP_ITEMS.length - 1)
  })

  it("shows Members and clients nothing (ST-01)", () => {
    for (const role of ["member", "client"] as const) {
      expect(visibleSetupItems({ role, kind: "business", isAvailable: allBuilt })).toEqual([])
    }
  })

  it("hides items whose page isn't built", () => {
    const shown = visibleSetupItems({
      role: "owner",
      kind: "business",
      isAvailable: (item) => item.unit === "U12",
    })
    expect(ids(shown)).toEqual(["business-details", "payment-details"])
  })
})

describe("setupChecklist", () => {
  const items = visibleSetupItems({ role: "owner", kind: "freelancer", isAvailable: allBuilt })

  it("marks done the items whose data exists and counts them", () => {
    const checklist = setupChecklist(items, new Set<SetupItemId>(["first-client", "payment-details"]))
    expect(checklist.total).toBe(5)
    expect(checklist.doneCount).toBe(2)
    expect(checklist.complete).toBe(false)
    expect(checklist.items.filter((item) => item.done).map((item) => item.id)).toEqual([
      "payment-details",
      "first-client",
    ])
    expect(showSetupChecklist(checklist)).toBe(true)
  })

  it("is complete, and no longer shown, when every visible item is done (U39)", () => {
    const checklist = setupChecklist(items, new Set(ids(items)))
    expect(checklist.complete).toBe(true)
    expect(showSetupChecklist(checklist)).toBe(false)
  })

  it("ignores done IDs for items the person doesn't see", () => {
    const checklist = setupChecklist(items, new Set<SetupItemId>(["invite-team"]))
    expect(checklist.doneCount).toBe(0)
  })

  it("isn't shown when there is nothing to show", () => {
    expect(showSetupChecklist(setupChecklist([], new Set()))).toBe(false)
  })
})
