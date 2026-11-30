import { describe, expect, it } from "vitest"

import {
  MAX_DOCUMENT_PAISE,
  MAX_LINE_PAISE,
  formatINR,
  formatINRInput,
  mulRate,
  parseINR,
  percentOf,
  roundDiv,
  sumPaise,
  toPaise,
} from "@/lib/money"

describe("roundDiv: half away from zero", () => {
  it.each([
    [125n, 10n, 13n],
    [-125n, 10n, -13n],
    [15n, 10n, 2n],
    [-15n, 10n, -2n],
    [25n, 10n, 3n],
    [-25n, 10n, -3n],
    [124n, 10n, 12n],
    [-124n, 10n, -12n],
    [126n, 10n, 13n],
    [-126n, 10n, -13n],
    [0n, 7n, 0n],
    [125n, -10n, -13n],
    [-125n, -10n, 13n],
    [1n, 3n, 0n],
    [2n, 3n, 1n],
  ])("%s / %s = %s", (n, d, expected) => {
    expect(roundDiv(n, d)).toBe(expected)
  })

  it("rejects division by zero", () => {
    expect(() => roundDiv(1n, 0n)).toThrow(RangeError)
  })

  it("makes a credit note exactly the negative of its invoice", () => {
    for (let n = -2000n; n <= 2000n; n += 1n) {
      expect(roundDiv(-n, 1000n)).toBe(-roundDiv(n, 1000n))
    }
  })
})

describe("mulRate: quantity in thousandths × rate", () => {
  it.each([
    // 1.5 hours at ₹1,000.00
    [1500n, 100_000n, 150_000n],
    // 0.333 units at ₹0.15 → 4.995 paise → 5
    [333n, 15n, 5n],
    // 0.001 units at ₹5.00 → 0.5 paise → 1
    [1n, 500n, 1n],
    // 0.001 units at ₹4.99 → 0.499 paise → 0
    [1n, 499n, 0n],
    // credit-note line: -1.5 × ₹0.33 → -0.495 → -0 → 0; -2.5 × 1 paisa → -2.5 → -3
    [-2500n, 1n, -3n],
  ])("%s × %s = %s", (q, r, expected) => {
    expect(mulRate(q, r)).toBe(expected)
  })

  it("stays exact at the line limit", () => {
    // 1,000,000 units at ₹100.00 = ₹10 crore exactly
    expect(mulRate(1_000_000_000n, 10_000n)).toBe(MAX_LINE_PAISE)
    // A product far beyond Number.MAX_SAFE_INTEGER loses nothing
    expect(mulRate(9_999_999_999n, 9_999_999_999n)).toBe(99_999_999_980_000_000n)
  })
})

describe("percentOf", () => {
  it.each([
    // 18% of ₹1,000.00
    [100_000n, 1800n, 18_000n],
    // 9% of ₹0.05 = 0.45 → 0
    [5n, 900n, 0n],
    // 9% of ₹0.50 = 4.5 → 5
    [50n, 900n, 5n],
    // credit note: 9% of −₹0.50 = −4.5 → −5
    [-50n, 900n, -5n],
    [0n, 1800n, 0n],
  ])("%s at %s bp = %s", (amount, bp, expected) => {
    expect(percentOf(amount, bp)).toBe(expected)
  })
})

describe("sumPaise and toPaise", () => {
  it("sums", () => {
    expect(sumPaise([100n, -40n, 5n])).toBe(65n)
    expect(sumPaise([])).toBe(0n)
  })

  it("accepts whole numbers and strings from the database", () => {
    expect(toPaise(12345650)).toBe(12345650n)
    expect(toPaise("12345650")).toBe(12345650n)
    expect(toPaise("-50")).toBe(-50n)
    expect(toPaise(7n)).toBe(7n)
  })

  it.each([1.5, Number.MAX_SAFE_INTEGER + 2, Number.NaN])("rejects the number %s", (value) => {
    expect(() => toPaise(value)).toThrow(RangeError)
  })

  it.each(["1.5", "abc", ""])("rejects the string %j", (value) => {
    expect(() => toPaise(value)).toThrow(RangeError)
  })
})

describe("formatINR", () => {
  it.each([
    [0n, "₹0.00"],
    [5n, "₹0.05"],
    [100n, "₹1.00"],
    [12345650n, "₹1,23,456.50"],
    [10_000_000n, "₹1,00,000.00"],
    [MAX_LINE_PAISE, "₹10,00,00,000.00"],
    [MAX_DOCUMENT_PAISE, "₹1,00,00,00,000.00"],
    [-123405n, "-₹1,234.05"],
    [-5n, "-₹0.05"],
  ])("%s → %s", (paise, expected) => {
    expect(formatINR(paise)).toBe(expected)
  })

  it("adds + to positive amounts only when signed", () => {
    expect(formatINR(12345n, { signed: true })).toBe("+₹123.45")
    expect(formatINR(-12345n, { signed: true })).toBe("-₹123.45")
    expect(formatINR(0n, { signed: true })).toBe("₹0.00")
  })
})

describe("formatINRInput", () => {
  it.each([
    [12345650n, "1,23,456.50"],
    [0n, "0.00"],
    [-1200n, "-12.00"],
  ])("%s → %s", (paise, expected) => {
    expect(formatINRInput(paise)).toBe(expected)
  })

  it("round-trips with parseINR", () => {
    for (const paise of [1n, 12345650n, MAX_LINE_PAISE]) {
      expect(parseINR(formatINRInput(paise))).toEqual({ ok: true, paise })
    }
  })
})

describe("parseINR", () => {
  it.each([
    ["₹1,23,456.5", 12345650n],
    ["₹1,23,456.50", 12345650n],
    ["1,23,456.50", 12345650n],
    ["123456.5", 12345650n],
    ["123,456.50", 12345650n],
    ["  ₹ 1,000  ", 100000n],
    ["Rs. 1,000", 100000n],
    ["rs 99", 9900n],
    ["INR 2500.75", 250075n],
    ["0", 0n],
    ["0.05", 5n],
    [".5", 50n],
    ["10.", 1000n],
    ["1,00,00,00,000", MAX_DOCUMENT_PAISE],
  ])("%j → %s", (text, expected) => {
    expect(parseINR(text)).toEqual({ ok: true, paise: expected })
  })

  it.each([
    ["", "empty"],
    ["   ", "empty"],
    ["abc", "invalid"],
    ["12a", "invalid"],
    ["1,,000", "invalid"],
    [",100", "invalid"],
    ["100,", "invalid"],
    ["1.2.3", "invalid"],
    ["₹", "invalid"],
    [".", "invalid"],
    ["1e5", "invalid"],
    ["12.345", "too_many_decimals"],
    ["-100", "negative"],
    ["₹-100", "negative"],
    ["1,00,00,00,000.01", "too_large"],
  ])("rejects %j as %s", (text, error) => {
    expect(parseINR(text)).toEqual({ ok: false, error })
  })

  it("allows negatives when asked", () => {
    expect(parseINR("-₹1,234.05", { allowNegative: true })).toEqual({ ok: true, paise: -123405n })
    expect(parseINR("−50", { allowNegative: true })).toEqual({ ok: true, paise: -5000n })
  })

  it("applies a custom limit", () => {
    expect(parseINR("10,00,00,000.01", { max: MAX_LINE_PAISE })).toEqual({ ok: false, error: "too_large" })
    expect(parseINR("10,00,00,000", { max: MAX_LINE_PAISE })).toEqual({ ok: true, paise: MAX_LINE_PAISE })
  })

  it("round-trips with formatINR", () => {
    for (const paise of [0n, 5n, 99n, 100n, 12345650n, 999_999_999n, MAX_DOCUMENT_PAISE]) {
      expect(parseINR(formatINR(paise))).toEqual({ ok: true, paise })
      expect(parseINR(formatINR(-paise), { allowNegative: true })).toEqual({ ok: true, paise: -paise })
    }
  })
})
