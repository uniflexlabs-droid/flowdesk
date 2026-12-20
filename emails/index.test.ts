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

describe("trial-ended email", () => {
  it("names the workspace and the plan it moved to, and links to the workspace", async () => {
    const email = await renderEmail("trial-ended", {
      workspaceName: "Meraki Studio",
      planName: "Free",
      workspaceUrl: "https://app.example.com/w/meraki",
    })
    expect(email.subject).toBe("Your trial has ended")
    expect(email.html).toContain("https://app.example.com/w/meraki")
    expect(email.text).toContain("Meraki Studio is now on the Free plan.")
    expect(email.text).toContain("Open workspace")
  })

  it("refuses a missing plan name", async () => {
    await expect(
      renderEmail("trial-ended", { workspaceName: "Meraki", planName: "", workspaceUrl: "https://app.example.com/w/m" }),
    ).rejects.toThrow()
  })
})

describe("member-invite email", () => {
  const props = {
    workspaceName: "Meraki Studio",
    inviterName: "Priya Sharma",
    access: "Admin",
    inviteUrl: "https://app.example.com/invite/abc",
    expiresOn: "27 Dec 2026",
  }

  it("says who invited them, to what, as what, and until when, with the link", async () => {
    const email = await renderEmail("member-invite", props)
    expect(email.subject).toBe("Priya Sharma invited you to Meraki Studio")
    expect(email.text).toContain("Priya Sharma invited you to Meraki Studio on FlowDesk.")
    expect(email.text).toContain("You'll join as an Admin.")
    expect(email.text).toContain("This invite expires on 27 Dec 2026.")
    expect(email.html).toContain('href="https://app.example.com/invite/abc"')
  })

  it("names the workspace when the inviter has no name", async () => {
    const email = await renderEmail("member-invite", { ...props, inviterName: null, access: "Member" })
    expect(email.subject).toBe("You're invited to Meraki Studio")
    expect(email.text).toContain("You're invited to Meraki Studio on FlowDesk.")
    expect(email.text).toContain("You'll join as a Member.")
  })

  it("refuses an unknown access level", async () => {
    await expect(renderEmail("member-invite", { ...props, access: "Owner" })).rejects.toThrow()
  })
})
