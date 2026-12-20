import { describe, expect, it } from "vitest"

import {
  can,
  fitsWithinLimit,
  remaining,
  toEntitlements,
  usageLevel,
  usagePercent,
  type EntitlementRow,
} from "./entitlements"

const GB = 1024 ** 3

function ents(...rows: EntitlementRow[]) {
  return toEntitlements(rows)
}

const flag = (key: string, enabled: boolean): EntitlementRow => ({
  key,
  kind: "flag",
  unit: null,
  enabled,
  limit_value: null,
  used: null,
})

const limit = (key: string, limitValue: number | null, used: number, enabled = true, unit = "count"): EntitlementRow => ({
  key,
  kind: "limit",
  unit,
  enabled,
  limit_value: limitValue,
  used,
})

describe("toEntitlements", () => {
  it("skips keys the code doesn't know yet instead of guessing", () => {
    const map = toEntitlements([flag("leads", true), flag("teleport", true)])
    expect(Object.keys(map)).toEqual(["leads"])
  })
})

describe("can", () => {
  it("follows a flag", () => {
    expect(can(ents(flag("leads", true)), "leads")).toBe(true)
    expect(can(ents(flag("leads", false)), "leads")).toBe(false)
  })

  it("is on for a limit with room or no limit, off for one switched off or set to zero", () => {
    expect(can(ents(limit("seats.included", 5, 5)), "seats.included")).toBe(true)
    expect(can(ents(limit("clients.active_limit", null, 40)), "clients.active_limit")).toBe(true)
    expect(can(ents(limit("custom_fields.limit", 10, 0, false)), "custom_fields.limit")).toBe(false)
    expect(can(ents(limit("custom_fields.limit", 0, 0)), "custom_fields.limit")).toBe(false)
  })

  it("throws for a key that wasn't loaded, so a gap fails a test, not a customer", () => {
    expect(() => can(ents(flag("leads", true)), "quotes")).toThrow(/not loaded/)
  })
})

describe("remaining and fitsWithinLimit", () => {
  it("counts what is left, never below zero; null when unlimited", () => {
    expect(remaining(ents(limit("seats.included", 5, 3)), "seats.included")).toBe(2)
    expect(remaining(ents(limit("seats.included", 5, 7)), "seats.included")).toBe(0)
    expect(remaining(ents(limit("clients.active_limit", null, 9)), "clients.active_limit")).toBeNull()
    expect(remaining(ents(limit("custom_fields.limit", 10, 0, false)), "custom_fields.limit")).toBe(0)
  })

  it("measures storage in bytes against a limit in GB", () => {
    const e = ents(limit("storage.gb", 10, 4 * GB, true, "gb"))
    expect(remaining(e, "storage.gb")).toBe(6 * GB)
    expect(fitsWithinLimit(e, "storage.gb", 6 * GB)).toBe(true)
    expect(fitsWithinLimit(e, "storage.gb", 6 * GB + 1)).toBe(false)
  })

  it("lets an action add up to the limit and no further", () => {
    const e = ents(limit("seats.included", 5, 4))
    expect(fitsWithinLimit(e, "seats.included")).toBe(true)
    expect(fitsWithinLimit(e, "seats.included", 2)).toBe(false)
    expect(fitsWithinLimit(ents(limit("clients.active_limit", null, 1e6)), "clients.active_limit", 100)).toBe(true)
  })

  it("refuses to treat a flag as a limit", () => {
    expect(() => remaining(ents(flag("leads", true)), "leads")).toThrow(/not a limit/)
  })
})

describe("usageLevel and usagePercent (pricing §6.3: notices at 80% and 100%)", () => {
  it.each([
    [79, "ok"],
    [80, "warning"],
    [99, "warning"],
    [100, "full"],
    [120, "full"],
  ] as const)("%i of 100 used is %s", (used, level) => {
    expect(usageLevel(ents(limit("seats.included", 100, used)), "seats.included")).toBe(level)
  })

  it("is ok when unlimited and full when the plan has none", () => {
    expect(usageLevel(ents(limit("clients.active_limit", null, 500)), "clients.active_limit")).toBe("ok")
    expect(usageLevel(ents(limit("custom_fields.limit", 0, 0)), "custom_fields.limit")).toBe("full")
    expect(usagePercent(ents(limit("clients.active_limit", null, 500)), "clients.active_limit")).toBeNull()
  })

  it("rounds the meter and caps it at 100", () => {
    expect(usagePercent(ents(limit("storage.gb", 10, 1.6 * GB, true, "gb")), "storage.gb")).toBe(16)
    expect(usagePercent(ents(limit("seats.included", 5, 7)), "seats.included")).toBe(100)
  })
})
