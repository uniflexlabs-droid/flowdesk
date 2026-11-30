import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  dateStringToLocalDate,
  DEFAULT_TZ,
  financialYearOf,
  formatDate,
  formatDayLabel,
  formatDateTime,
  isDateString,
  isOverdue,
  localDateToDateString,
  todayIn,
} from "@/lib/dates"

// The server runs in UTC on Vercel; these tests force the same, so a result
// can't depend on the machine's own time zone.
const originalTz = process.env.TZ
beforeAll(() => {
  process.env.TZ = "UTC"
})
afterAll(() => {
  process.env.TZ = originalTz
})

describe("isOverdue (LB-02, U03-AC-02)", () => {
  it("is not overdue at 23:59 IST on the due date", () => {
    // 12 Nov 2026 23:59 IST = 12 Nov 18:29 UTC
    expect(isOverdue("2026-11-12", DEFAULT_TZ, new Date("2026-11-12T18:29:00Z"))).toBe(false)
  })

  it("is overdue from 00:00 IST the next day", () => {
    // 13 Nov 2026 00:00 IST = 12 Nov 18:30 UTC, still 12 Nov on a UTC server
    expect(isOverdue("2026-11-12", DEFAULT_TZ, new Date("2026-11-12T18:30:00Z"))).toBe(true)
  })

  it("is not overdue before the due date", () => {
    expect(isOverdue("2026-11-12", DEFAULT_TZ, new Date("2026-11-01T06:00:00Z"))).toBe(false)
  })

  it("uses the workspace time zone, not the server's", () => {
    const now = new Date("2026-11-12T20:00:00Z") // 13 Nov 01:30 IST, 12 Nov 15:00 in New York
    expect(isOverdue("2026-11-12", "Asia/Kolkata", now)).toBe(true)
    expect(isOverdue("2026-11-12", "America/New_York", now)).toBe(false)
  })

  it("rejects a malformed due date", () => {
    expect(() => isOverdue("12-11-2026", DEFAULT_TZ)).toThrow(RangeError)
    expect(() => isOverdue("2026-02-30", DEFAULT_TZ)).toThrow(RangeError)
  })
})

describe("todayIn", () => {
  it.each([
    ["2026-11-12T18:29:59Z", "2026-11-12"],
    ["2026-11-12T18:30:00Z", "2026-11-13"],
    ["2026-12-31T18:30:00Z", "2027-01-01"],
    ["2026-03-31T18:29:59Z", "2026-03-31"],
  ])("%s is %s in IST", (instant, expected) => {
    expect(todayIn("Asia/Kolkata", new Date(instant))).toBe(expected)
  })
})

describe("financialYearOf", () => {
  it.each([
    ["2026-03-31", { start: "2025-04-01", end: "2026-03-31", label: "2025-26", short: "25-26" }],
    ["2026-04-01", { start: "2026-04-01", end: "2027-03-31", label: "2026-27", short: "26-27" }],
    ["2026-11-30", { start: "2026-04-01", end: "2027-03-31", label: "2026-27", short: "26-27" }],
    ["2099-06-15", { start: "2099-04-01", end: "2100-03-31", label: "2099-00", short: "99-00" }],
    ["2100-01-10", { start: "2099-04-01", end: "2100-03-31", label: "2099-00", short: "99-00" }],
  ])("%s → %o", (date, expected) => {
    expect(financialYearOf(date)).toEqual(expected)
  })
})

describe("formatDate and formatDateTime", () => {
  it.each([
    ["2026-11-09", "09 Nov 2026"],
    ["2026-01-01", "01 Jan 2026"],
    ["2026-12-31", "31 Dec 2026"],
  ])("%s → %s", (date, expected) => {
    expect(formatDate(date)).toBe(expected)
  })

  it("shows an instant as the day it was in the time zone", () => {
    const instant = new Date("2026-11-12T18:30:00Z")
    expect(formatDate(instant)).toBe("13 Nov 2026")
    expect(formatDate(instant, "UTC")).toBe("12 Nov 2026")
  })

  it("formats date and time in 24-hour IST", () => {
    expect(formatDateTime(new Date("2026-11-09T09:00:00Z"))).toBe("09 Nov 2026, 14:30")
  })
})

describe("isDateString", () => {
  it("accepts real dates only", () => {
    expect(isDateString("2028-02-29")).toBe(true)
    expect(isDateString("2026-02-29")).toBe(false)
    expect(isDateString("2026-13-01")).toBe(false)
    expect(isDateString("2026-1-01")).toBe(false)
  })
})

describe("dateStringToLocalDate and localDateToDateString", () => {
  it("is local midnight of the same calendar day", () => {
    const date = dateStringToLocalDate("2026-11-09")
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2026, 10, 9, 0])
  })

  it("round-trips, including leap days and year ends", () => {
    for (const day of ["2026-11-09", "2028-02-29", "2026-12-31", "2027-01-01"]) {
      expect(localDateToDateString(dateStringToLocalDate(day))).toBe(day)
    }
  })

  it("rejects a date that doesn't exist", () => {
    expect(() => dateStringToLocalDate("2026-02-30")).toThrow(RangeError)
  })
})

describe("formatDayLabel", () => {
  it("starts with the day number the calendar shows", () => {
    expect(formatDayLabel(new Date(2026, 10, 9))).toBe("9 November 2026, Monday")
    expect(formatDayLabel(new Date(2028, 1, 29))).toBe("29 February 2028, Tuesday")
  })
})
