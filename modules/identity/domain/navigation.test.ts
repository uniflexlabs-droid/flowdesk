import { describe, expect, it } from "vitest"

import { NAV_ITEMS, navItemForPath, roleLabel, visibleNavigation, type NavigationInput } from "./navigation"

const allBuilt: NavigationInput["isAvailable"] = () => true

function ids(input: NavigationInput): string[] {
  return visibleNavigation(input).flatMap((group) => group.items.map((item) => item.id))
}

describe("visibleNavigation: the §4.4 / §3.5 matrix with every page built", () => {
  const everything = [
    "dashboard",
    "my-work",
    "clients",
    "leads",
    "catalog",
    "price-cards",
    "quotes",
    "contracts",
    "scopes",
    "projects",
    "tasks",
    "invoices",
    "payments",
    "expenses",
    "docs",
    "settings",
  ]

  it("shows the Owner every item, in sidebar order", () => {
    expect(ids({ role: "owner", isAvailable: allBuilt })).toEqual(everything)
  })

  it("shows the Admin the same items as the Owner", () => {
    expect(ids({ role: "admin", isAvailable: allBuilt })).toEqual(everything)
  })

  it("shows a Member My work, Clients, Projects, Tasks and Docs (plus Dashboard until U18)", () => {
    expect(ids({ role: "member", isAvailable: allBuilt })).toEqual([
      "dashboard",
      "my-work",
      "clients",
      "projects",
      "tasks",
      "docs",
    ])
  })

  it("shows a Client nothing: the portal has its own navigation", () => {
    expect(visibleNavigation({ role: "client", isAvailable: allBuilt })).toEqual([])
  })

  it("labels the groups as §4.4 does", () => {
    const groups = visibleNavigation({ role: "owner", isAvailable: allBuilt })
    expect(groups.map((g) => [g.id, g.label])).toEqual([
      ["main", null],
      ["crm", "CRM"],
      ["sales", "Sales"],
      ["work", "Work"],
      ["money", "Money"],
      ["docs", null],
      ["footer", null],
    ])
  })
})

describe("visibleNavigation: availability and plan", () => {
  it("hides items whose page doesn't exist yet: today managers see Dashboard and Settings, Members Dashboard", () => {
    for (const role of ["owner", "admin"] as const) {
      expect(ids({ role })).toEqual(["dashboard", "settings"])
    }
    expect(ids({ role: "member" })).toEqual(["dashboard"])
  })

  it("hides an item when the plan lacks its feature", () => {
    const shown = ids({ role: "owner", isAvailable: allBuilt, can: (feature) => feature !== "leads" })
    expect(shown).not.toContain("leads")
    expect(shown).toContain("clients")
  })

  it("drops a group with no visible item", () => {
    const groups = visibleNavigation({
      role: "owner",
      isAvailable: allBuilt,
      can: (feature) => feature !== "invoices",
    })
    expect(groups.map((g) => g.id)).not.toContain("money")
  })
})

describe("NAV_ITEMS", () => {
  it("has unique ids and hrefs", () => {
    expect(new Set(NAV_ITEMS.map((i) => i.id)).size).toBe(NAV_ITEMS.length)
    expect(new Set(NAV_ITEMS.map((i) => i.href)).size).toBe(NAV_ITEMS.length)
  })
})

describe("navItemForPath", () => {
  it("matches an item's page and the pages under it", () => {
    expect(navItemForPath("/w/acme/dashboard", "acme")?.id).toBe("dashboard")
    expect(navItemForPath("/w/acme/clients/123", "acme")?.id).toBe("clients")
    expect(navItemForPath("/w/acme/dashboard?notice=x", "acme")?.id).toBe("dashboard")
  })

  it("doesn't match a prefix of another word or another workspace", () => {
    expect(navItemForPath("/w/acme/dashboards", "acme")).toBeNull()
    expect(navItemForPath("/w/other/dashboard", "acme")).toBeNull()
    expect(navItemForPath("/w/acme", "acme")).toBeNull()
  })
})

describe("roleLabel", () => {
  it("names roles in human words", () => {
    expect(roleLabel("owner")).toBe("Owner")
    expect(roleLabel("client")).toBe("Client")
  })
})
