import { describe, expect, it } from "vitest"

import { GST_STATE_CODES, gstinCheckChar } from "@/lib/validators"

import { INDIA_STATES } from "./domain/states"
import {
  SETTINGS_MESSAGES,
  brandColorSchema,
  businessSchema,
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
