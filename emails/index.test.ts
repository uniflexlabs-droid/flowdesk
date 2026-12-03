import { describe, expect, it } from "vitest"

import { renderEmail } from "@/emails"

describe("renderEmail", () => {
  it("renders the layout with the studio's name, the footer and a plain-text version", async () => {
    const email = await renderEmail("test", { studioName: "Meraki Studio", message: "Your invoice is ready." })
    expect(email.subject).toBe("Test email")
    expect(email.html).toContain("Meraki Studio")
    expect(email.html).toContain("Your invoice is ready.")
    expect(email.html).toContain("Sent with FlowDesk by Uniflex Labs")
    expect(email.text).toContain("Meraki Studio")
    expect(email.text).toContain("Your invoice is ready.")
    expect(email.text).toContain("Sent with FlowDesk by Uniflex Labs")
    expect(email.text).not.toContain("<")
  })

  it("falls back to the app name without a studio", async () => {
    const email = await renderEmail("test", { message: "Hello" })
    expect(email.text.trim().startsWith("FlowDesk")).toBe(true)
  })

  it("refuses props that don't match the template", async () => {
    await expect(renderEmail("test", { message: "" })).rejects.toThrow()
  })
})
