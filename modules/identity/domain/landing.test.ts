import { describe, expect, it } from "vitest"

import { resolveLanding, workspaceLandingPath, type LandingMembership } from "./landing"

// PG-02 §4: where people land after sign-in (U06-AC-03).

const m = (
  handle: string,
  role: LandingMembership["role"],
  joinedAt = "2026-11-01T00:00:00Z",
): LandingMembership => ({ workspaceId: `ws-${handle}`, handle, role, joinedAt })

const owned = m("pixel-house", "owner", "2026-11-05T00:00:00Z")
const admin = m("north-studio", "admin", "2026-11-02T00:00:00Z")
const member = m("kite-labs", "member", "2026-11-03T00:00:00Z")
const client = m("blue-agency", "client", "2026-11-04T00:00:00Z")

describe("resolveLanding", () => {
  describe("row 1: invite link", () => {
    it("goes to invite acceptance", () => {
      expect(resolveLanding({ inviteToken: "abc123", memberships: [] })).toEqual({ path: "/invite/abc123" })
    })

    it("beats a deep link and existing memberships", () => {
      const landing = resolveLanding({
        inviteToken: "abc123",
        next: "/w/pixel-house/invoices",
        memberships: [owned],
      })
      expect(landing).toEqual({ path: "/invite/abc123" })
    })

    it("encodes the token", () => {
      expect(resolveLanding({ inviteToken: "a/b?c", memberships: [] }).path).toBe("/invite/a%2Fb%3Fc")
    })

    it("ignores a blank token", () => {
      expect(resolveLanding({ inviteToken: "  ", memberships: [] })).toEqual({ path: "/onboarding" })
    })
  })

  describe("row 2: deep link with access", () => {
    it("opens a studio page for staff", () => {
      const next = "/w/pixel-house/invoices/inv_1?tab=payments#history"
      expect(resolveLanding({ next, memberships: [owned] })).toEqual({ path: next })
    })

    it("opens a portal page for a client", () => {
      const next = "/w/blue-agency/portal/invoices/inv_1"
      expect(resolveLanding({ next, memberships: [client] })).toEqual({ path: next })
    })

    it("matches the handle case-insensitively", () => {
      expect(resolveLanding({ next: "/w/Pixel-House/tasks", memberships: [owned] }).notice).toBeUndefined()
    })

    it("opens the workspace root for any role", () => {
      expect(resolveLanding({ next: "/w/blue-agency", memberships: [client] })).toEqual({ path: "/w/blue-agency" })
      expect(resolveLanding({ next: "/w/kite-labs/", memberships: [member] })).toEqual({ path: "/w/kite-labs/" })
    })

    it("opens pages outside a workspace", () => {
      expect(resolveLanding({ next: "/onboarding", memberships: [] })).toEqual({ path: "/onboarding" })
    })
  })

  describe("row 3: deep link without access", () => {
    it("refuses a workspace the person isn't in", () => {
      expect(resolveLanding({ next: "/w/someone-else/invoices", memberships: [owned] })).toEqual({
        path: "/w/pixel-house/dashboard",
        notice: "no-access",
      })
    })

    it("refuses a client opening a studio page", () => {
      expect(resolveLanding({ next: "/w/blue-agency/invoices", memberships: [client] })).toEqual({
        path: "/w/blue-agency/portal",
        notice: "no-access",
      })
    })

    it("refuses staff opening the portal", () => {
      expect(resolveLanding({ next: "/w/kite-labs/portal", memberships: [member] })).toEqual({
        path: "/w/kite-labs/dashboard",
        notice: "no-access",
      })
    })

    it("does not treat /portalx as the portal", () => {
      expect(resolveLanding({ next: "/w/blue-agency/portalx", memberships: [client] }).notice).toBe("no-access")
    })

    it("refuses a malformed handle", () => {
      expect(resolveLanding({ next: "/w/%E0%A4%A/tasks", memberships: [owned] }).notice).toBe("no-access")
    })

    it("sends someone with no workspace to setup, with the notice", () => {
      expect(resolveLanding({ next: "/w/pixel-house/tasks", memberships: [] })).toEqual({
        path: "/onboarding",
        notice: "no-access",
      })
    })

    it("ignores a missing or blank next without a notice", () => {
      expect(resolveLanding({ next: null, memberships: [owned] })).toEqual({ path: "/w/pixel-house/dashboard" })
      expect(resolveLanding({ next: " ", memberships: [owned] })).toEqual({ path: "/w/pixel-house/dashboard" })
    })
  })

  describe("row 4: has memberships", () => {
    const all = [member, client, admin, owned]

    it("prefers the last-used workspace", () => {
      expect(resolveLanding({ memberships: all, lastWorkspaceId: client.workspaceId })).toEqual({
        path: "/w/blue-agency/portal",
      })
    })

    it("falls back to the owned workspace when the last one is no longer a membership", () => {
      expect(resolveLanding({ memberships: all, lastWorkspaceId: "ws-removed" })).toEqual({
        path: "/w/pixel-house/dashboard",
      })
    })

    it("uses the owned workspace when there is no last one", () => {
      expect(resolveLanding({ memberships: all })).toEqual({ path: "/w/pixel-house/dashboard" })
    })

    it("uses the first membership by join order when none is owned", () => {
      expect(resolveLanding({ memberships: [client, member, admin] })).toEqual({ path: "/w/north-studio/dashboard" })
    })

    it("breaks a join-time tie by workspace ID", () => {
      const a = m("aaa", "member", "2026-11-01T00:00:00Z")
      const b = m("bbb", "client", "2026-11-01T00:00:00Z")
      expect(resolveLanding({ memberships: [b, a] })).toEqual({ path: "/w/aaa/dashboard" })
    })

    it("lands a client on My project (SI-AC-09)", () => {
      expect(resolveLanding({ memberships: [client] })).toEqual({ path: "/w/blue-agency/portal" })
    })
  })

  describe("row 5: no memberships", () => {
    it("goes to workspace setup", () => {
      expect(resolveLanding({ memberships: [] })).toEqual({ path: "/onboarding" })
      expect(resolveLanding({ memberships: [], hadWorkspace: false })).toEqual({ path: "/onboarding" })
    })

    it("sends someone removed from every workspace to the no-workspace page (SI-BR-11)", () => {
      expect(resolveLanding({ memberships: [], hadWorkspace: true })).toEqual({ path: "/no-workspace" })
    })

    it("keeps the no-access notice for a removed person's deep link", () => {
      expect(resolveLanding({ next: "/w/pixel-house/tasks", memberships: [], hadWorkspace: true })).toEqual({
        path: "/no-workspace",
        notice: "no-access",
      })
    })

    it("ignores hadWorkspace when there is a membership", () => {
      expect(resolveLanding({ memberships: [owned], hadWorkspace: true })).toEqual({ path: "/w/pixel-house/dashboard" })
    })
  })
})

describe("workspaceLandingPath (SI-AC-02)", () => {
  it.each([
    ["owner", "/w/acme/dashboard"],
    ["admin", "/w/acme/dashboard"],
    ["member", "/w/acme/dashboard"],
    ["client", "/w/acme/portal"],
  ] as const)("%s lands on %s", (role, path) => {
    expect(workspaceLandingPath("acme", role)).toBe(path)
  })
})
