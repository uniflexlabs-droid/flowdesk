import { describe, expect, it } from "vitest"

import { toEntitlements, type EntitlementRow } from "./entitlements"
import { FEATURE_KEYS } from "./feature-keys"
import { METER_KEYS, daysLeftText, limitMessage, limitReachedMessage, trialDaysLeft, usageText } from "./usage"

const GB = 1024 ** 3

const limit = (key: string, limitValue: number | null, used: number, unit = "count", enabled = true): EntitlementRow => ({
  key,
  kind: "limit",
  unit,
  enabled,
  limit_value: limitValue,
  used,
})

describe("METER_KEYS", () => {
  it("are all catalogue keys", () => {
    for (const key of METER_KEYS) expect(FEATURE_KEYS).toContain(key)
  })
})

describe("usageText", () => {
  it("reads as used of limit, with Indian grouping and storage in GB", () => {
    const e = toEntitlements([
      limit("seats.included", 5, 1),
      limit("clients.active_limit", null, 1234),
      limit("storage.gb", 10, 1.64 * GB, "gb"),
      limit("custom_fields.limit", 1500, 1200),
    ])
    expect(usageText(e, "seats.included")).toBe("1 of 5")
    expect(usageText(e, "clients.active_limit")).toBe("1,234 · Unlimited")
    expect(usageText(e, "storage.gb")).toBe("1.6 of 10 GB")
    expect(usageText(e, "custom_fields.limit")).toBe("1,200 of 1,500")
  })
})

describe("limitMessage", () => {
  it("says nothing under 80%", () => {
    expect(limitMessage(toEntitlements([limit("seats.included", 5, 3)]), "seats.included")).toBeNull()
  })

  it("names what is used at 80% and asks for an upgrade at 100%", () => {
    expect(limitMessage(toEntitlements([limit("seats.included", 5, 4)]), "seats.included")).toBe(
      "You've used 4 of 5 seats.",
    )
    expect(limitMessage(toEntitlements([limit("clients.active_limit", 2, 2)]), "clients.active_limit")).toBe(
      "You've used all 2 active clients. Upgrade to add more.",
    )
    expect(limitMessage(toEntitlements([limit("storage.gb", 10, 9 * GB, "gb")]), "storage.gb")).toBe(
      "You've used 9 of 10 GB of storage.",
    )
  })

  it("reads naturally for a limit of one and for none", () => {
    expect(limitMessage(toEntitlements([limit("seats.included", 1, 1)]), "seats.included")).toBe(
      "You've used your only seat. Upgrade to add more.",
    )
    expect(
      limitMessage(toEntitlements([limit("custom_fields.limit", 10, 0, "count", false)]), "custom_fields.limit"),
    ).toBe("Your plan doesn't include custom fields. Upgrade to add them.")
  })
})

describe("limitReachedMessage", () => {
  it("explains a counted limit and leaves other keys to the generic message", () => {
    expect(limitReachedMessage(toEntitlements([limit("seats.included", 5, 5)]), "seats.included")).toBe(
      "You've used all 5 seats. Upgrade to add more.",
    )
    expect(limitReachedMessage(toEntitlements([limit("forms.limit", 3, 3)]), "forms.limit")).toBeNull()
  })
})

describe("trialDaysLeft and daysLeftText", () => {
  const now = new Date("2026-12-12T10:00:00+05:30")

  it("rounds part of a day up and never goes below zero", () => {
    expect(trialDaysLeft("2026-12-26T10:00:00+05:30", now)).toBe(14)
    expect(trialDaysLeft("2026-12-12T13:00:00+05:30", now)).toBe(1)
    expect(trialDaysLeft("2026-12-11T10:00:00+05:30", now)).toBe(0)
  })

  it("reads as days left", () => {
    expect(daysLeftText(14)).toBe("14 days left")
    expect(daysLeftText(1)).toBe("1 day left")
    expect(daysLeftText(0)).toBe("Ends today")
  })
})
