import { describe, expect, it } from "vitest"

import {
  GST_STATE_CODES,
  gstinCheckChar,
  gstinMatchesPan,
  gstinSchema,
  gstinStateCode,
  ifscSchema,
  indianMobileSchema,
  isValidGstin,
  isValidIfsc,
  isValidIndianMobile,
  isValidPan,
  isValidPin,
  isValidUpi,
  normalizeIndianMobile,
  panSchema,
  pinSchema,
  upiSchema,
} from "@/lib/validators"

// Real-format GSTINs whose check characters match published examples.
const VALID_GSTINS = ["27AAPFU0939F1ZV", "29AAGCB7383J1Z4", "07AAACR5055K1Z9", "33AABCT1332L1ZL"]

/** A GSTIN with a valid check character for any 14-character prefix. */
const withCheck = (first14: string) => first14 + gstinCheckChar(first14)

describe("GSTIN (U03-AC-03)", () => {
  it.each(VALID_GSTINS)("accepts %s", (gstin) => {
    expect(isValidGstin(gstin)).toBe(true)
  })

  it("accepts lower case and spaces, normalising them", () => {
    expect(isValidGstin(" 27aapfu0939f1zv ")).toBe(true)
    expect(gstinSchema.parse("27aapfu0939f1zv")).toBe("27AAPFU0939F1ZV")
  })

  it.each([
    ["27AAPFU0939F1ZW", "wrong check character"],
    ["29AAGCB7383J1Z5", "wrong check character"],
    [withCheck("00AAPFU0939F1Z"), "state code 00"],
    [withCheck("39AAPFU0939F1Z"), "state code 39"],
    [withCheck("99AAPFU0939F1Z"), "state code 99"],
    [withCheck("27AAPXU0939F1Z"), "bad PAN holder type"],
    [withCheck("27AAPFU0939F0Z"), "entity code 0"],
    [withCheck("27AAPFU0939F1Y"), "14th character not Z"],
    ["27AAPFU0939F1Z", "too short"],
    ["27AAPFU0939F1ZVX", "too long"],
    ["", "empty"],
  ])("rejects %s (%s)", (gstin) => {
    expect(isValidGstin(gstin)).toBe(false)
  })

  it("knows every state code from 01 to 38 and 97", () => {
    expect(GST_STATE_CODES.size).toBe(39)
    expect(isValidGstin(withCheck("38AAPFU0939F1Z"))).toBe(true)
    expect(isValidGstin(withCheck("97AAPFU0939F1Z"))).toBe(true)
  })

  it("reads the state code and checks the embedded PAN", () => {
    expect(gstinStateCode("27AAPFU0939F1ZV")).toBe("27")
    expect(gstinMatchesPan("27AAPFU0939F1ZV", "aapfu0939f")).toBe(true)
    expect(gstinMatchesPan("27AAPFU0939F1ZV", "AAPFU0939G")).toBe(false)
  })

  it("gives a user-facing message", () => {
    const result = gstinSchema.safeParse("27AAPFU0939F1ZW")
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe("Enter a valid GSTIN, like 27AAPFU0939F1ZV")
  })
})

describe("PAN", () => {
  it.each(["AAPFU0939F", "abcpd1234e", "AAACR5055K"])("accepts %s", (pan) => {
    expect(isValidPan(pan)).toBe(true)
  })
  it.each(["AAPXU0939F", "AAPFU093F", "AAPFU09391", "1APFU0939F", ""])("rejects %s", (pan) => {
    expect(isValidPan(pan)).toBe(false)
  })
  it("normalises", () => {
    expect(panSchema.parse(" aapfu0939f ")).toBe("AAPFU0939F")
  })
})

describe("IFSC", () => {
  it.each(["HDFC0001234", "SBIN0000691", "icic0abc123"])("accepts %s", (ifsc) => {
    expect(isValidIfsc(ifsc)).toBe(true)
  })
  it.each(["HDFC1001234", "HDF00001234", "HDFC000123", "HDFC00012345"])("rejects %s", (ifsc) => {
    expect(isValidIfsc(ifsc)).toBe(false)
  })
  it("normalises", () => {
    expect(ifscSchema.parse("hdfc0001234")).toBe("HDFC0001234")
  })
})

describe("UPI ID", () => {
  it.each(["studio@okaxis", "priya.design@ybl", "9876543210@paytm", "Studio_Works-1@okhdfcbank"])(
    "accepts %s",
    (upi) => {
      expect(isValidUpi(upi)).toBe(true)
    },
  )
  it.each(["studio", "@okaxis", "studio@", "studio@ok axis", "studio@@okaxis", "s@okaxis", "studio@1bank"])(
    "rejects %s",
    (upi) => {
      expect(isValidUpi(upi)).toBe(false)
    },
  )
  it("normalises to lower case", () => {
    expect(upiSchema.parse(" Studio@OKAXIS ")).toBe("studio@okaxis")
  })
})

describe("PIN code", () => {
  it.each(["400001", "560 034", "110001"])("accepts %s", (pin) => {
    expect(isValidPin(pin)).toBe(true)
  })
  it.each(["040001", "40001", "4000011", "40000a"])("rejects %s", (pin) => {
    expect(isValidPin(pin)).toBe(false)
  })
  it("normalises", () => {
    expect(pinSchema.parse("560 034")).toBe("560034")
  })
})

describe("Indian mobile", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["+91-98765-43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["(+91) 6000000000", "+916000000000"],
  ])("normalises %s to %s", (input, expected) => {
    expect(normalizeIndianMobile(input)).toBe(expected)
    expect(indianMobileSchema.parse(input)).toBe(expected)
  })

  it.each(["5876543210", "987654321", "98765432101", "+1 9876543210", "abcdefghij", ""])("rejects %s", (input) => {
    expect(isValidIndianMobile(input)).toBe(false)
    expect(indianMobileSchema.safeParse(input).success).toBe(false)
  })
})
