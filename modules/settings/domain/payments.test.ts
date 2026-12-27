import { describe, expect, it } from "vitest"

import { maskAccountNumber, normalizeAccountNumber, paymentDetailsComplete } from "./payments"

describe("maskAccountNumber", () => {
  it("shows only the last four digits", () => {
    expect(maskAccountNumber("50100123456789")).toBe("•••• 6789")
  })
})

describe("normalizeAccountNumber", () => {
  it("drops spaces and hyphens", () => {
    expect(normalizeAccountNumber(" 5010 0123-456789 ")).toBe("50100123456789")
  })
})

describe("paymentDetailsComplete (Add payment details)", () => {
  const empty = { upiId: null, bankAccountNumber: null, bankIfsc: null }

  it("is done with a UPI ID or a bank account", () => {
    expect(paymentDetailsComplete(empty)).toBe(false)
    expect(paymentDetailsComplete({ ...empty, upiId: "studio@okaxis" })).toBe(true)
    expect(paymentDetailsComplete({ ...empty, bankAccountNumber: "50100123456789", bankIfsc: "HDFC0001234" })).toBe(true)
    expect(paymentDetailsComplete({ ...empty, bankAccountNumber: "50100123456789" })).toBe(false)
  })
})
