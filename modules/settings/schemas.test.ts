import { describe, expect, it } from "vitest"

import { GST_STATE_CODES, gstinCheckChar } from "@/lib/validators"

import { INDIA_STATES } from "./domain/states"
import {
  DOCUMENT_MESSAGES,
  PAYMENT_MESSAGES,
  SETTINGS_MESSAGES,
  brandColorSchema,
  businessSchema,
  deleteWorkspaceSchema,
  documentDefaultsSchema,
  hasBankAccount,
  paymentDetailsSchema,
  portalDefaultsSchema,
  handleSchema,
  logoUploadSchema,
  workspaceSchema,
  type BusinessInput,
} from "./schemas"

// A real-format GSTIN for any state, with the right check character.
const gstinFor = (state: string, pan = "AAPFU0939F") => {
  const first14 = `${state}${pan}1Z`
  return first14 + gstinCheckChar(first14)
}

const MAHARASHTRA_GSTIN = "27AAPFU0939F1ZV"

const business = (overrides: Partial<BusinessInput> = {}): BusinessInput => ({
  legalName: "Pixel Works LLP",
  addressLine1: "12 Hill Road",
  addressLine2: "",
  city: "Mumbai",
  stateCode: "27",
  pinCode: "400050",
  gstRegistered: true,
  gstin: MAHARASHTRA_GSTIN,
  pan: "AAPFU0939F",
  defaultSacCode: "998391",
  defaultGstRateBp: 1800,
  ...overrides,
})

const messagesAt = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }, field: string) =>
  result.error?.issues.filter((issue) => issue.path[0] === field).map((issue) => issue.message) ?? []

describe("INDIA_STATES", () => {
  it("has exactly the codes the GSTIN validator accepts", () => {
    expect(new Set(INDIA_STATES.map((s) => s.code))).toEqual(GST_STATE_CODES)
  })
})

describe("businessSchema", () => {
  it("accepts a complete registered business and normalises its codes", () => {
    const result = businessSchema.safeParse(business({ gstin: " 27aapfu0939f1zv ", pan: "aapfu0939f", pinCode: "400 050" }))
    expect(result.success).toBe(true)
    expect(result.data).toMatchObject({ gstin: MAHARASHTRA_GSTIN, pan: "AAPFU0939F", pinCode: "400050", addressLine2: null })
  })

  it("refuses a GSTIN with a wrong check character (U12-AC-01)", () => {
    const result = businessSchema.safeParse(business({ gstin: "27AAPFU0939F1ZA" }))
    expect(messagesAt(result, "gstin")).toEqual(["Enter a valid GSTIN, like 27AAPFU0939F1ZV"])
  })

  it("refuses a GSTIN for another state and names that state (ST-02, U12-AC-01)", () => {
    const result = businessSchema.safeParse(business({ gstin: gstinFor("29") }))
    expect(messagesAt(result, "gstin")).toEqual(["This GSTIN is for Karnataka. Pick that state or check the number."])
  })

  it("needs a GSTIN when registered, and a state for it", () => {
    expect(messagesAt(businessSchema.safeParse(business({ gstin: "" })), "gstin")).toEqual([SETTINGS_MESSAGES.gstinRequired])
    expect(messagesAt(businessSchema.safeParse(business({ stateCode: "" })), "stateCode")).toEqual([SETTINGS_MESSAGES.state])
  })

  it("drops the GSTIN when not registered", () => {
    const result = businessSchema.safeParse(business({ gstRegistered: false, gstin: "27AAPFU0939F1ZA" }))
    expect(result.success).toBe(false) // a typed GSTIN must still be valid
    const clean = businessSchema.safeParse(business({ gstRegistered: false }))
    expect(clean.data?.gstin).toBeNull()
  })

  it("refuses a PAN that differs from the GSTIN's", () => {
    expect(messagesAt(businessSchema.safeParse(business({ pan: "AAPFU0939G" })), "pan")).toEqual([SETTINGS_MESSAGES.panMismatch])
  })

  it("refuses states no longer offered, a bad PIN, SAC and rate", () => {
    const unregistered = { gstRegistered: false, gstin: "" }
    expect(messagesAt(businessSchema.safeParse(business({ ...unregistered, stateCode: "28" })), "stateCode")).toEqual([
      SETTINGS_MESSAGES.state,
    ])
    expect(messagesAt(businessSchema.safeParse(business({ pinCode: "040005" })), "pinCode")).toHaveLength(1)
    expect(messagesAt(businessSchema.safeParse(business({ defaultSacCode: "123456" })), "defaultSacCode")).toEqual([
      SETTINGS_MESSAGES.sac,
    ])
    expect(messagesAt(businessSchema.safeParse(business({ defaultGstRateBp: 1200 })), "defaultGstRateBp")).toEqual([
      SETTINGS_MESSAGES.gstRate,
    ])
  })

  it("allows a business with nothing filled in yet", () => {
    const empty = businessSchema.safeParse({ gstRegistered: false, defaultGstRateBp: 1800 })
    expect(empty.success).toBe(true)
    expect(empty.data).toMatchObject({ legalName: null, stateCode: null, gstin: null, pan: null })
  })

  it("limits text lengths", () => {
    expect(messagesAt(businessSchema.safeParse(business({ legalName: "x".repeat(201) })), "legalName")).toEqual([
      SETTINGS_MESSAGES.legalName,
    ])
    expect(messagesAt(businessSchema.safeParse(business({ city: "x".repeat(101) })), "city")).toEqual([SETTINGS_MESSAGES.city])
  })

  it("drops keys it doesn't know", () => {
    const result = businessSchema.safeParse({ ...business(), workspaceId: "other", role: "owner" })
    expect(result.data).not.toHaveProperty("workspaceId")
    expect(result.data).not.toHaveProperty("role")
  })
})

describe("workspaceSchema", () => {
  const valid = { name: "Pixel Works", timeZone: "Asia/Kolkata", workingDays: [6, 1, 2, 2, 3], workStartsAt: "10:00", workEndsAt: "19:00" }

  it("accepts and normalises the working days", () => {
    expect(workspaceSchema.parse(valid).workingDays).toEqual([1, 2, 3, 6])
  })

  it("refuses a bad name, time zone, no days, and an end before the start", () => {
    expect(messagesAt(workspaceSchema.safeParse({ ...valid, name: " a " }), "name")).toEqual([SETTINGS_MESSAGES.workspaceName])
    expect(messagesAt(workspaceSchema.safeParse({ ...valid, timeZone: "Mars/Base" }), "timeZone")).toEqual([
      SETTINGS_MESSAGES.timeZone,
    ])
    expect(messagesAt(workspaceSchema.safeParse({ ...valid, workingDays: [8] }), "workingDays")).toEqual([
      SETTINGS_MESSAGES.workingDays,
    ])
    expect(messagesAt(workspaceSchema.safeParse({ ...valid, workEndsAt: "10:00" }), "workEndsAt")).toEqual([
      SETTINGS_MESSAGES.endsAfterStarts,
    ])
    expect(messagesAt(workspaceSchema.safeParse({ ...valid, workStartsAt: "9:00" }), "workStartsAt")).toEqual([
      SETTINGS_MESSAGES.time,
    ])
  })
})

describe("handleSchema", () => {
  it("lowercases and accepts a good handle", () => {
    expect(handleSchema.parse({ handle: " Pixel-Works-2 " }).handle).toBe("pixel-works-2")
  })

  it.each(["ab", "x".repeat(41), "pixel--works", "-pixel", "pixel_works", "pixel works"])("refuses %j", (handle) => {
    expect(handleSchema.safeParse({ handle }).success).toBe(false)
  })
})

describe("brandColorSchema and logoUploadSchema", () => {
  it("takes a preset key or null, nothing else", () => {
    expect(brandColorSchema.safeParse({ brandColor: "violet" }).success).toBe(true)
    expect(brandColorSchema.safeParse({ brandColor: null }).success).toBe(true)
    expect(brandColorSchema.safeParse({ brandColor: "#7A2FA6" }).success).toBe(false)
  })

  it("takes PNG, JPG and WebP up to 2 MB", () => {
    expect(logoUploadSchema.safeParse({ contentType: "image/webp", size: 2 * 1024 * 1024 }).success).toBe(true)
    expect(messagesAt(logoUploadSchema.safeParse({ contentType: "image/svg+xml", size: 10 }), "contentType")).toEqual([
      SETTINGS_MESSAGES.logoType,
    ])
    expect(messagesAt(logoUploadSchema.safeParse({ contentType: "image/png", size: 2 * 1024 * 1024 + 1 }), "size")).toEqual([
      SETTINGS_MESSAGES.logoSize,
    ])
  })
})

// --- U12c --------------------------------------------------------------------------

describe("paymentDetailsSchema", () => {
  const blank = {
    upiId: "",
    upiPayeeName: "",
    bankAccountName: "",
    bankAccountNumber: "",
    bankAccountNumberConfirm: "",
    bankIfsc: "",
    bankName: "",
    bankBranch: "",
    showUpiOnInvoices: true,
    showBankOnInvoices: true,
  }
  const bank = {
    bankAccountName: "Pixel Works LLP",
    bankAccountNumber: "5010 0123 4567 89",
    bankAccountNumberConfirm: "50100123456789",
    bankIfsc: "hdfc0001234",
    bankName: "HDFC Bank",
  }
  const issues = (input: object) => {
    const result = paymentDetailsSchema.safeParse({ ...blank, ...input })
    return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]))
  }

  it("accepts nothing at all, and blanks become null", () => {
    const parsed = paymentDetailsSchema.parse(blank)
    expect(parsed).toMatchObject({ upiId: null, bankAccountNumber: null, bankIfsc: null })
    expect(hasBankAccount(parsed)).toBe(false)
  })

  it("normalizes UPI ID, account number and IFSC, and parses its own output", () => {
    const parsed = paymentDetailsSchema.parse({ ...blank, ...bank, upiId: " Studio@OKAxis ", upiPayeeName: "Pixel Works" })
    expect(parsed).toMatchObject({ upiId: "studio@okaxis", bankAccountNumber: "50100123456789", bankIfsc: "HDFC0001234" })
    expect(paymentDetailsSchema.parse(parsed)).toEqual(parsed)
  })

  it("pairs the UPI ID with a payee name", () => {
    expect(issues({ upiId: "studio@okaxis" })).toEqual({ upiPayeeName: PAYMENT_MESSAGES.payeeRequired })
    expect(issues({ upiPayeeName: "Pixel" })).toEqual({ upiId: PAYMENT_MESSAGES.upiRequired })
    expect(issues({ upiId: "not a upi", upiPayeeName: "Pixel" })).toHaveProperty("upiId")
  })

  it("asks for the account number twice", () => {
    expect(issues({ ...bank, bankAccountNumberConfirm: "50100123456788" })).toEqual({
      bankAccountNumberConfirm: PAYMENT_MESSAGES.accountNumberConfirm,
    })
    expect(issues({ ...bank, bankAccountNumber: "12345", bankAccountNumberConfirm: "12345" })).toEqual({
      bankAccountNumber: PAYMENT_MESSAGES.accountNumber,
    })
  })

  it("keeps the saved number when left blank, but needs the rest of the account", () => {
    expect(issues({ ...bank, bankAccountNumber: "", bankAccountNumberConfirm: "" })).toEqual({})
    expect(issues({ bankName: "HDFC Bank" })).toEqual({
      bankAccountName: PAYMENT_MESSAGES.accountNameRequired,
      bankIfsc: PAYMENT_MESSAGES.ifscRequired,
    })
    expect(issues({ ...bank, bankIfsc: "HDFC1001234" })).toHaveProperty("bankIfsc")
  })
})

describe("documentDefaultsSchema", () => {
  const valid = {
    prefixes: { invoice: "INV", retainer: "RET", creditNote: "CN", receipt: "RCT", quotation: "QT", scope: "SOW", contract: "CTR" },
    paymentTermsDays: 15,
    paymentSchedule: [
      { label: "On signing", percentBp: 5000, trigger: "on_signing" },
      { label: "Before final files", percentBp: 5000, trigger: "manual" },
    ],
    defaultTerms: "",
    invoiceFooter: "",
  }
  const issues = (input: object) => {
    const result = documentDefaultsSchema.safeParse({ ...valid, ...input })
    return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]))
  }

  it("accepts the defaults, leaves reminders out when not sent, and parses its own output", () => {
    const parsed = documentDefaultsSchema.parse(valid)
    expect(parsed).toMatchObject({ defaultTerms: null, invoiceFooter: null })
    expect(parsed).not.toHaveProperty("paymentRemindersEnabled")
    expect(documentDefaultsSchema.parse(parsed)).toEqual(parsed)
  })

  it("upper-cases prefixes and refuses bad or shared ones", () => {
    expect(documentDefaultsSchema.parse({ ...valid, prefixes: { ...valid.prefixes, invoice: "pw26" } }).prefixes.invoice).toBe("PW26")
    expect(issues({ prefixes: { ...valid.prefixes, invoice: "INVOIC" } })).toEqual({ "prefixes.invoice": DOCUMENT_MESSAGES.prefix })
    expect(issues({ prefixes: { ...valid.prefixes, invoice: "IN/V" } })).toEqual({ "prefixes.invoice": DOCUMENT_MESSAGES.prefix })
    expect(issues({ prefixes: { ...valid.prefixes, creditNote: "INV" } })).toEqual({
      "prefixes.creditNote": DOCUMENT_MESSAGES.prefixTaken,
    })
  })

  it("takes payment terms from a text field, 0 to 180 whole days", () => {
    expect(documentDefaultsSchema.parse({ ...valid, paymentTermsDays: "30" }).paymentTermsDays).toBe(30)
    for (const bad of [-1, 181, 7.5, "abc"]) {
      expect(issues({ paymentTermsDays: bad })).toEqual({ paymentTermsDays: DOCUMENT_MESSAGES.paymentTerms })
    }
  })

  it("needs a schedule of 1 to 6 payments adding up to 100%", () => {
    const item = (label: string, percentBp: number) => ({ label, percentBp, trigger: "manual" })
    expect(issues({ paymentSchedule: [item("A", 6000), item("B", 3000)] })).toEqual({
      paymentSchedule: DOCUMENT_MESSAGES.scheduleTotal,
    })
    expect(issues({ paymentSchedule: [] })).toHaveProperty("paymentSchedule")
    expect(issues({ paymentSchedule: Array.from({ length: 7 }, (_, i) => item(`P${i}`, i === 0 ? 4000 : 1000)) })).toHaveProperty(
      "paymentSchedule",
    )
    expect(issues({ paymentSchedule: [item("A", Number.NaN), item("B", 5000)] })).toHaveProperty("paymentSchedule.0.percentBp")
    expect(issues({ paymentSchedule: [item(" ", 5000), item("B", 5000)] })).toEqual({
      "paymentSchedule.0.label": DOCUMENT_MESSAGES.scheduleLabel,
    })
  })

  it("limits terms and footer", () => {
    expect(issues({ defaultTerms: "x".repeat(5001) })).toEqual({ defaultTerms: DOCUMENT_MESSAGES.terms })
    expect(issues({ invoiceFooter: "x".repeat(301) })).toEqual({ invoiceFooter: DOCUMENT_MESSAGES.footer })
  })
})

describe("portalDefaultsSchema", () => {
  it("takes three switches and drops anything else", () => {
    expect(
      portalDefaultsSchema.parse({ showInvoices: false, showProgress: true, allowMessages: false, workspaceId: "x" }),
    ).toEqual({ showInvoices: false, showProgress: true, allowMessages: false })
    expect(portalDefaultsSchema.safeParse({ showInvoices: "yes" }).success).toBe(false)
  })
})

describe("deleteWorkspaceSchema (U12d)", () => {
  it("trims the typed name and asks for one", () => {
    expect(deleteWorkspaceSchema.parse({ confirmName: "  Pixel Works " })).toEqual({ confirmName: "Pixel Works" })
    const empty = deleteWorkspaceSchema.safeParse({ confirmName: "   " })
    expect(empty.success).toBe(false)
    expect(empty.error?.issues[0]?.message).toBe("Type the workspace name to confirm.")
  })
})
