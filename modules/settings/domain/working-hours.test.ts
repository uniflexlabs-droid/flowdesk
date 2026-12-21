import { describe, expect, it } from "vitest"

import {
  DEFAULT_WORKING_HOURS,
  formatWorkingHours,
  normalizeWorkingDays,
  startsBeforeEnds,
  toHourMinute,
} from "./working-hours"

describe("formatWorkingHours", () => {
  it("shows the default as Mon–Sat, 10:00–19:00", () => {
    expect(formatWorkingHours(DEFAULT_WORKING_HOURS)).toBe("Mon–Sat, 10:00–19:00")
  })

  it("lists days that aren't a run of three or more", () => {
    expect(formatWorkingHours({ days: [1, 3, 5], startsAt: "09:00", endsAt: "17:00" })).toBe("Mon, Wed, Fri, 09:00–17:00")
    expect(formatWorkingHours({ days: [6, 7], startsAt: "09:00", endsAt: "13:00" })).toBe("Sat, Sun, 09:00–13:00")
    expect(formatWorkingHours({ days: [1, 2, 3, 5, 6, 7], startsAt: "10:00:00", endsAt: "18:30:00" })).toBe(
      "Mon–Wed, Fri–Sun, 10:00–18:30",
    )
  })
})

describe("working day and time helpers", () => {
  it("sorts and de-duplicates days, dropping anything outside 1–7", () => {
    expect(normalizeWorkingDays([7, 1, 1, 0, 8, 3])).toEqual([1, 3, 7])
  })

  it("trims seconds and compares times", () => {
    expect(toHourMinute("10:00:00")).toBe("10:00")
    expect(startsBeforeEnds("09:30", "10:00")).toBe(true)
    expect(startsBeforeEnds("10:00", "10:00")).toBe(false)
  })
})
