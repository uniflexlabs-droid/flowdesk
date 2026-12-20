import { describe, expect, it } from "vitest"

import { businessDetailsComplete, gstRateLabel, type BusinessDetails } from "./business"
import { selectableStates, stateByCode } from "./states"

const complete: BusinessDetails = {
  legalName: "Pixel Works LLP",
  addressLine1: "12 Hill Road",
  city: "Mumbai",
  stateCode: "27",
  pinCode: "400050",
  gstRegistered: true,
  gstin: "27AAPFU0939F1ZV",
}

describe("businessDetailsComplete", () => {
  it("is true with legal name, address, city, state, PIN and a GSTIN when registered", () => {
    expect(businessDetailsComplete(complete)).toBe(true)
    expect(businessDetailsComplete({ ...complete, gstRegistered: false, gstin: null })).toBe(true)
  })

  it.each(["legalName", "addressLine1", "city", "stateCode", "pinCode"] as const)("is false without %s", (field) => {
    expect(businessDetailsComplete({ ...complete, [field]: null })).toBe(false)
    expect(businessDetailsComplete({ ...complete, [field]: "  " })).toBe(false)
  })

  it("is false when registered without a GSTIN", () => {
    expect(businessDetailsComplete({ ...complete, gstin: null })).toBe(false)
  })
})

describe("gstRateLabel", () => {
  it("shows basis points as a percentage", () => {
    expect([0, 500, 1800, 4000].map(gstRateLabel)).toEqual(["0%", "5%", "18%", "40%"])
  })
})

describe("states", () => {
  it("finds a state by code", () => {
    expect(stateByCode("27")?.name).toBe("Maharashtra")
    expect(stateByCode("99")).toBeUndefined()
    expect(stateByCode(null)).toBeUndefined()
  })

  it("offers only current states, by name", () => {
    const offered = selectableStates()
    expect(offered.map((s) => s.code)).not.toContain("25")
    expect(offered.map((s) => s.code)).not.toContain("28")
    expect(offered[0]?.name).toBe("Andaman and Nicobar Islands")
  })
})
