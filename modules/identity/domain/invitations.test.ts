import { describe, expect, it } from "vitest"

import {
  INVITE_VALID_DAYS,
  canManageInvite,
  canManageMember,
  daysSince,
  invitableRoles,
  inviteState,
  maskEmail,
  type MemberAction,
} from "./invitations"

const DAY = 86_400_000

describe("inviteState (SI-BR-02)", () => {
  const sent = new Date("2026-12-20T10:00:00Z")
  const expiresAt = new Date(sent.getTime() + INVITE_VALID_DAYS * DAY)

  it("is pending until the 7 days are up, then expired", () => {
    expect(inviteState({ status: "pending", expiresAt }, new Date(expiresAt.getTime() - 1000))).toBe("pending")
    expect(inviteState({ status: "pending", expiresAt }, expiresAt)).toBe("expired")
    expect(inviteState({ status: "pending", expiresAt: expiresAt.toISOString() }, new Date(expiresAt.getTime() + 1000))).toBe("expired")
  })

  it("keeps accepted and cancelled whatever the date", () => {
    const late = new Date(expiresAt.getTime() + DAY)
    expect(inviteState({ status: "accepted", expiresAt }, late)).toBe("accepted")
    expect(inviteState({ status: "cancelled", expiresAt }, late)).toBe("cancelled")
  })
})

describe("daysSince", () => {
  it("counts whole days and never goes below 0", () => {
    const now = new Date("2026-12-20T10:00:00Z")
    expect(daysSince(new Date(now.getTime() - 2.5 * DAY), now)).toBe(2)
    expect(daysSince(now, now)).toBe(0)
    expect(daysSince(new Date(now.getTime() + DAY), now)).toBe(0)
  })
})

describe("maskEmail (PG-02 §9)", () => {
  it("keeps the first character and the domain", () => {
    expect(maskEmail("asha@meraki.in")).toBe("a•••@meraki.in")
    expect(maskEmail("a@x.com")).toBe("a•••@x.com")
  })

  it("hides everything when there's no usable address", () => {
    expect(maskEmail("nobody")).toBe("•••")
    expect(maskEmail("@x.com")).toBe("•••")
  })
})

describe("who can invite whom (SI-D-05, TM-01)", () => {
  it("lets the Owner invite both, an Admin only Members, nobody else anything", () => {
    expect(invitableRoles("owner")).toEqual(["admin", "member"])
    expect(invitableRoles("admin")).toEqual(["member"])
    expect(invitableRoles("member")).toEqual([])
    expect(invitableRoles("client")).toEqual([])
  })

  it("keeps Admin invites the Owner's", () => {
    expect(canManageInvite("owner", "admin")).toBe(true)
    expect(canManageInvite("admin", "member")).toBe(true)
    expect(canManageInvite("admin", "admin")).toBe(false)
    expect(canManageInvite("member", "member")).toBe(false)
  })
})

describe("canManageMember (TM-01, TM-02)", () => {
  const owner = { role: "owner" as const, userId: "o" }
  const admin = { role: "admin" as const, userId: "a" }
  const member = { role: "member" as const, userId: "m" }
  const otherAdmin = { role: "admin" as const, userId: "a2" }
  const actions: MemberAction[] = ["edit", "change-access", "remove", "make-owner"]

  const allowed = (actor: typeof owner | typeof admin | typeof member, target: { role: "owner" | "admin" | "member" | "client"; userId: string }) =>
    actions.filter((action) => canManageMember(actor, target, action))

  it("lets the Owner do everything to Admins, and all but ownership to Members", () => {
    expect(allowed(owner, admin)).toEqual(actions)
    expect(allowed(owner, member)).toEqual(["edit", "change-access", "remove"])
  })

  it("lets an Admin edit and remove Members only", () => {
    expect(allowed(admin, member)).toEqual(["edit", "remove"])
    expect(allowed(admin, otherAdmin)).toEqual([])
  })

  it("never touches the Owner, yourself or a client; Members do nothing", () => {
    expect(allowed(admin, owner)).toEqual([])
    expect(allowed(owner, owner)).toEqual([])
    expect(allowed(admin, admin)).toEqual([])
    expect(allowed(owner, { role: "client", userId: "c" })).toEqual([])
    expect(allowed(member, { role: "member", userId: "m2" })).toEqual([])
  })
})
