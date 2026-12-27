import { describe, expect, it } from "vitest"

import {
  DEFAULT_PAYMENT_SCHEDULE,
  DOCUMENT_NUMBER_MAX,
  DOCUMENT_SERIES,
  PREFIX_RE,
  duplicatePrefixes,
  financialYearShortIn,
  formatDocumentNumber,
  nextNumberPreview,
  normalizePrefix,
  parseStoredSchedule,
  percentLabel,
  scheduleTotalBp,
  toStoredSchedule,
  type DocumentPrefixes,
} from "./documents"

const defaults = Object.fromEntries(DOCUMENT_SERIES.map((s) => [s.key, s.defaultPrefix])) as DocumentPrefixes

describe("formatDocumentNumber (§3.7, U12-AC-04)", () => {
  it("prints prefix, financial year and a four-digit counter", () => {
    expect(formatDocumentNumber("INV", "26-27", 1)).toBe("INV/26-27/0001")
    expect(formatDocumentNumber("CN", "26-27", 42)).toBe("CN/26-27/0042")
    expect(formatDocumentNumber("INV", "26-27", 12345)).toBe("INV/26-27/12345")
  })

  it("keeps the longest prefix within GST's 16 characters up to 9,999", () => {
    expect(formatDocumentNumber("ABCDE", "26-27", 9999)).toHaveLength(DOCUMENT_NUMBER_MAX)
  })

  it("has the plan's default prefixes", () => {
    expect(defaults).toEqual({
      invoice: "INV",
      retainer: "RET",
      creditNote: "CN",
      receipt: "RCT",
      quotation: "QT",
      scope: "SOW",
      contract: "CTR",
    })
    for (const prefix of Object.values(defaults)) expect(PREFIX_RE.test(prefix)).toBe(true)
  })
})

describe("nextNumberPreview: the financial year in the workspace's time zone", () => {
  // 31 Mar 2027 23:59 IST is 18:29 UTC; 1 Apr 2027 00:00 IST is 18:30 UTC.
  const lastMinute = new Date("2027-03-31T18:29:00Z")
  const firstMinute = new Date("2027-03-31T18:30:00Z")

  it("turns over at midnight on 1 April in Asia/Kolkata", () => {
    expect(nextNumberPreview("INV", "Asia/Kolkata", lastMinute)).toBe("INV/26-27/0001")
    expect(nextNumberPreview("INV", "Asia/Kolkata", firstMinute)).toBe("INV/27-28/0001")
  })

  it("uses the workspace's own zone, not the server's", () => {
    // Still 31 March in London at 18:30 UTC.
    expect(financialYearShortIn("Europe/London", firstMinute)).toBe("26-27")
    expect(financialYearShortIn("Asia/Kolkata", firstMinute)).toBe("27-28")
  })
})

describe("prefixes", () => {
  it("normalizes to capitals without spaces", () => {
    expect(normalizePrefix(" pw 26 ")).toBe("PW26")
  })

  it("finds series that reuse an earlier prefix", () => {
    expect(duplicatePrefixes(defaults)).toEqual([])
    expect(duplicatePrefixes({ ...defaults, creditNote: "INV", contract: "INV" })).toEqual(["creditNote", "contract"])
  })
})

describe("payment schedule", () => {
  it("defaults to 50% on signing and 50% before final files, adding up to 100%", () => {
    expect(DEFAULT_PAYMENT_SCHEDULE).toEqual([
      { label: "On signing", percentBp: 5000, trigger: "on_signing" },
      { label: "Before final files", percentBp: 5000, trigger: "manual" },
    ])
    expect(scheduleTotalBp(DEFAULT_PAYMENT_SCHEDULE)).toBe(10_000)
  })

  it("round-trips through the stored shape", () => {
    const stored = toStoredSchedule(DEFAULT_PAYMENT_SCHEDULE)
    expect(stored[0]).toEqual({ label: "On signing", percent_bp: 5000, trigger: "on_signing" })
    expect(parseStoredSchedule(stored)).toEqual(DEFAULT_PAYMENT_SCHEDULE)
  })

  it("falls back to the default for a stored value it can't read", () => {
    for (const bad of [null, {}, [], [{ label: "x" }], [{ label: "x", percent_bp: 10000, trigger: "on_date" }]]) {
      expect(parseStoredSchedule(bad)).toEqual(DEFAULT_PAYMENT_SCHEDULE)
    }
  })

  it("labels percentages with up to two decimals", () => {
    expect(percentLabel(5000)).toBe("50%")
    expect(percentLabel(3333)).toBe("33.33%")
    expect(percentLabel(10_000)).toBe("100%")
  })
})
