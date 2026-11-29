import { describe, expect, it } from "vitest"

import { scrubEvent, scrubText } from "./scrub"

describe("scrubText", () => {
  it.each([
    ["email", "sent to asha.k+work@meraki.studio today", "sent to [redacted] today"],
    ["GSTIN", "GSTIN 27AAPFU0939F1ZV on file", "GSTIN [redacted] on file"],
    ["PAN", "PAN AAPFU0939F", "PAN [redacted]"],
    ["rupee symbol", "paid ₹1,25,000.50", "paid [redacted]"],
    ["Rs.", "Rs. 4500 due", "[redacted] due"],
    ["INR", "INR 99 left", "[redacted] left"],
    ["mobile with +91", "call +91 98765 43210", "call [redacted]"],
    ["bare mobile", "call 9876543210 now", "call [redacted] now"],
  ])("removes %s", (_kind, input, expected) => {
    expect(scrubText(input)).toBe(expected)
  })

  it("keeps UUIDs and request IDs", () => {
    const text = "workspace 9f8c2e1a-6d4b-4c3a-9a7e-5f1b2c3d4e5f request req_01HZX9876543210"
    expect(scrubText(text)).toBe(text)
  })
})

describe("scrubEvent", () => {
  it("keeps only the user ID and drops request bodies and cookies", () => {
    const event = {
      message: "Invoice failed for asha@meraki.studio",
      user: { id: "u-1", email: "asha@meraki.studio", ip_address: "1.2.3.4" },
      request: { url: "/w/meraki/invoices", data: { amount: 500 }, cookies: { sb: "x" }, headers: { Authorization: "Bearer t" } },
      extra: { workspaceId: "w-1", notes: ["GSTIN 27AAPFU0939F1ZV"] },
    }
    expect(scrubEvent(event)).toEqual({
      message: "Invoice failed for [redacted]",
      user: { id: "u-1" },
      request: { url: "/w/meraki/invoices", data: "[redacted]", cookies: "[redacted]", headers: { Authorization: "[redacted]" } },
      extra: { workspaceId: "w-1", notes: ["GSTIN [redacted]"] },
    })
  })

  it("leaves an event without a user alone", () => {
    expect(scrubEvent({ message: "ok" })).toEqual({ message: "ok" })
  })
})
