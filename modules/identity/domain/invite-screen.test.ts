import { describe, expect, it } from "vitest"

import { acceptLabel, inviteAccessLabel, invitePath, inviteScreen, inviteTokenFromPath } from "./invite-screen"

const pending = { state: "pending", email: "asha@meraki.in" } as const
const signedInAs = (email: string | null, isMemberOfWorkspace = false) => ({ email, isMemberOfWorkspace })
const TOKEN = "A".repeat(43)

describe("inviteScreen (PG-02 §5.3)", () => {
  it("shows one unusable screen for unknown, cancelled and expired, signed in or not", () => {
    expect(inviteScreen({ state: "unusable" }, null)).toEqual({ screen: "unusable" })
    expect(inviteScreen({ state: "unusable" }, signedInAs("asha@meraki.in"))).toEqual({ screen: "unusable" })
  })

  it("sends a used invite to sign-in when signed out, else to the landing page (SI-BR-05)", () => {
    expect(inviteScreen({ state: "accepted" }, null)).toEqual({ screen: "sign-in" })
    expect(inviteScreen({ state: "accepted" }, signedInAs("someone@else.in"))).toEqual({ screen: "landing" })
  })

  it("offers the ways in when signed out", () => {
    expect(inviteScreen(pending, null)).toEqual({ screen: "signed-out" })
  })

  it("shows Accept to the invited email, ignoring case and spaces", () => {
    expect(inviteScreen(pending, signedInAs("asha@meraki.in"))).toEqual({ screen: "accept" })
    expect(inviteScreen(pending, signedInAs(" Asha@Meraki.IN "))).toEqual({ screen: "accept" })
  })

  it("sends someone already in the workspace to their landing page", () => {
    expect(inviteScreen(pending, signedInAs("asha@meraki.in", true))).toEqual({ screen: "landing" })
    expect(inviteScreen(pending, signedInAs("other@meraki.in", true))).toEqual({ screen: "landing" })
  })

  it("refuses another account, with the Google wording after Google (SI-AC-06)", () => {
    expect(inviteScreen(pending, signedInAs("other@meraki.in"))).toEqual({ screen: "wrong-account", viaGoogle: false })
    expect(inviteScreen(pending, signedInAs(null))).toEqual({ screen: "wrong-account", viaGoogle: false })
    expect(inviteScreen(pending, signedInAs("other@gmail.com"), { viaGoogle: true })).toEqual({
      screen: "wrong-account",
      viaGoogle: true,
    })
  })
})

describe("invite copy", () => {
  it("labels the button by kind", () => {
    expect(acceptLabel("member", "Meraki Studio")).toBe("Join Meraki Studio")
    expect(acceptLabel("client", "Meraki Studio")).toBe("Open my project")
  })

  it("names the access", () => {
    expect(inviteAccessLabel("member", "member")).toBe("as Member")
    expect(inviteAccessLabel("member", "admin")).toBe("as Admin")
    expect(inviteAccessLabel("client", "client")).toBe("to their client portal")
  })
})

describe("invite paths", () => {
  it("builds the page path, with the Google marker when asked", () => {
    expect(invitePath(TOKEN)).toBe(`/invite/${TOKEN}`)
    expect(invitePath(TOKEN, { viaGoogle: true })).toBe(`/invite/${TOKEN}?via=google`)
  })

  it("finds the token only in an invite path", () => {
    expect(inviteTokenFromPath(`/invite/${TOKEN}`)).toBe(TOKEN)
    expect(inviteTokenFromPath(`/invite/${TOKEN}?via=google`)).toBe(TOKEN)
    expect(inviteTokenFromPath(`/invite/short`)).toBeNull()
    expect(inviteTokenFromPath(`/invite/${TOKEN}/more`)).toBeNull()
    expect(inviteTokenFromPath(`/w/meraki/invite/${TOKEN}`)).toBeNull()
    expect(inviteTokenFromPath(undefined)).toBeNull()
  })
})
