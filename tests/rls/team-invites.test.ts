import { createHash } from "node:crypto"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  addMember,
  addTestOverride,
  adminClient,
  cleanup,
  createTestAccount,
  createTestInvitation,
  createTestUser,
  createTestWorkspace,
  runId,
  setTestPlan,
  type TestClient,
} from "../fixtures/factories"
import { actors, expectWriteDenied, type Actors } from "./helpers"

// U11a team functions (docs/specs/U11a-team-invites-data.md): invite_member,
// resend_invitation, cancel_invitation, update_member, remove_member,
// transfer_ownership, team_members, peek_invitation. TM-01, TM-02, TM-03,
// SI-BR-03, -04, -08, SI-AC-10, SI-AC-12, U11-AC-01, U11-AC-02, U11-AC-03
// (both halves; the delete half since U12d).

const DENIED = "42501"
const NO_SEATS = "53400"
const DUPLICATE = "23505"
const NOT_FOUND = "P0002"
const BAD_INPUT = "22023"

let a: Actors
let n = 0
const email = (label: string) => `u11-${runId}-${label}-${++n}@example.test`

beforeAll(async () => {
  a = await actors()
  // Room for the invites below; seat limits get their own workspace.
  await setTestPlan(a.workspaceId, "agency")
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

function invite(
  client: TestClient,
  { workspaceId = a.workspaceId, to = email("x"), role = "member" as "member" | "admin", name = "Asha" } = {},
) {
  return client.rpc("invite_member", {
    p_workspace_id: workspaceId,
    p_email: to,
    p_name: name,
    p_job_title: "Designer",
    p_role: role,
  })
}

async function invitationRow(id: string) {
  const { data, error } = await adminClient().from("invitations").select("*").eq("id", id).single()
  if (error) throw new Error(`Could not read the invitation: ${error.code}`)
  return data
}

async function roleOf(workspaceId: string, userId: string) {
  const { data, error } = await adminClient()
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle()
  if (error) throw new Error(`Could not read the membership: ${error.code}`)
  return data?.role ?? null
}

const sha256 = (token: string) => createHash("sha256").update(token).digest("hex")

describe("invite_member", () => {
  it("lets the Owner invite an Admin and an Admin invite a Member; stores only the token's hash", async () => {
    const owner = await invite(a.owner.client, { role: "admin" })
    expect(owner.error).toBeNull()
    const row = owner.data?.[0]
    expect(row).toMatchObject({ resent: false })
    expect(row?.token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    const stored = await invitationRow(row!.invitation_id)
    expect(stored).toMatchObject({ kind: "member", role: "admin", name: "Asha", job_title: "Designer", status: "pending" })
    expect(stored.token_hash).toBe(sha256(row!.token))
    expect(stored.invited_by).toBe(a.owner.userId)

    const admin = await invite(a.admin.client, { role: "member" })
    expect(admin.error).toBeNull()
  })

  it("refuses an Admin inviting an Admin (U11-AC-01)", async () => {
    const to = email("admin-by-admin")
    const { error } = await invite(a.admin.client, { role: "admin", to })
    expect(error?.code).toBe(DENIED)
    const { data } = await adminClient().from("invitations").select("id").eq("email", to)
    expect(data).toEqual([])
  })

  it("refuses Members, Clients, outsiders and anonymous callers", async () => {
    for (const client of [a.member.client, a.client.client, a.outsider.client]) {
      expect((await invite(client)).error?.code).toBe(DENIED)
    }
    expect((await invite(a.anon)).error?.code).toBe(DENIED)
  })

  it("refuses a Freelancer workspace (SI-AC-12)", async () => {
    const owner = await createTestUser("freelancer")
    const ws = await createTestWorkspace(owner, "freelancer")
    await setTestPlan(ws, "agency")
    expect((await invite(owner.client, { workspaceId: ws })).error?.code).toBe(DENIED)
  })

  it("refuses someone already in the workspace (SI-BR-08)", async () => {
    const { error } = await invite(a.owner.client, { to: a.member.email.toUpperCase() })
    expect(error?.code).toBe(DUPLICATE)
    expect(error?.message).toBe("Already in this workspace")
  })

  it("validates its input", async () => {
    expect((await invite(a.owner.client, { to: "no-at-sign" })).error?.code).toBe(BAD_INPUT)
    expect((await invite(a.owner.client, { name: "  " })).error?.code).toBe(BAD_INPUT)
    const { error } = await a.owner.client.rpc("invite_member", {
      p_workspace_id: a.workspaceId,
      p_email: email("owner-role"),
      p_name: "X",
      p_job_title: "",
      p_role: "owner",
    })
    expect(error?.code).toBe(BAD_INPUT)
  })

  it("resends instead of duplicating: one pending row, new token, old link dead (SI-BR-04)", async () => {
    const to = email("twice")
    const first = (await invite(a.owner.client, { to })).data![0]!
    const second = await invite(a.admin.client, { to, name: "Asha R" })
    expect(second.error).toBeNull()
    expect(second.data?.[0]).toMatchObject({ invitation_id: first.invitation_id, resent: true })
    expect(second.data?.[0]?.token).not.toBe(first.token)

    const { data: rows } = await adminClient().from("invitations").select("id, name").eq("email", to)
    expect(rows).toEqual([{ id: first.invitation_id, name: "Asha R" }])

    const joiner = await createTestUser("twice")
    // The invite is for `to`, so check the token itself through peek_invitation.
    const old = await joiner.client.rpc("peek_invitation", { p_token: first.token })
    expect(old.data?.[0]?.state).toBe("unusable")
    const fresh = await joiner.client.rpc("peek_invitation", { p_token: second.data![0]!.token })
    expect(fresh.data?.[0]?.state).toBe("pending")
  })

  it("won't let an Admin re-send an Admin invite by inviting the same email", async () => {
    const to = email("admin-reinvite")
    await invite(a.owner.client, { to, role: "admin" })
    expect((await invite(a.admin.client, { to, role: "member" })).error?.code).toBe(DENIED)
  })

  it("leaves the table closed to direct writes", async () => {
    await expectWriteDenied(a.owner.client, "invitations", {
      op: "insert",
      row: { workspace_id: a.workspaceId, kind: "member", email: email("direct"), role: "admin", token_hash: "0".repeat(64) },
    })
    await expectWriteDenied(a.owner.client, "invitations", {
      op: "update",
      set: { role: "admin" },
      match: { workspace_id: a.workspaceId },
    })
  })
})

describe("seat limit (TM-03, U11-AC-02)", () => {
  it("counts pending invites, refuses at the limit, and frees a seat on cancel", async () => {
    const owner = await createTestUser("seats")
    const ws = await createTestWorkspace(owner)
    await setTestPlan(ws, "agency")
    await addTestOverride(ws, "seats.included", { limitValue: 2 })

    const first = await invite(owner.client, { workspaceId: ws })
    expect(first.error).toBeNull()
    const second = await invite(owner.client, { workspaceId: ws })
    expect(second.error?.code).toBe(NO_SEATS)

    // An expired pending invite holds no seat, and reviving it needs one.
    const expired = await createTestInvitation(ws, {
      kind: "member",
      email: email("expired"),
      role: "member",
      expiresAt: new Date(Date.now() - 60_000),
    })
    expect((await owner.client.rpc("resend_invitation", { p_invitation_id: expired.id })).error?.code).toBe(NO_SEATS)

    const cancel = await owner.client.rpc("cancel_invitation", { p_invitation_id: first.data![0]!.invitation_id })
    expect(cancel.error).toBeNull()
    expect((await invite(owner.client, { workspaceId: ws })).error).toBeNull()
  })
})

describe("resend_invitation and cancel_invitation (SI-BR-03)", () => {
  it("gives a new link with a reset expiry and kills the old one", async () => {
    const to = email("resend")
    const sent = (await invite(a.owner.client, { to })).data![0]!
    await adminClient()
      .from("invitations")
      .update({ expires_at: new Date(Date.now() + 60_000).toISOString() })
      .eq("id", sent.invitation_id)

    const { data, error } = await a.admin.client.rpc("resend_invitation", { p_invitation_id: sent.invitation_id })
    expect(error).toBeNull()
    const again = data![0]!
    expect(again).toMatchObject({ email: to, name: "Asha", role: "member", kind: "member" })
    expect(new Date(again.expires_at).getTime()).toBeGreaterThan(Date.now() + 6.9 * 86_400_000)
    expect((await invitationRow(sent.invitation_id)).token_hash).toBe(sha256(again.token))
    expect((await a.anon.rpc("peek_invitation", { p_token: sent.token })).data?.[0]?.state).toBe("unusable")
  })

  it("refuses an Admin on an Admin invite, and Members and outsiders on any (U11-AC-01)", async () => {
    const adminInvite = (await invite(a.owner.client, { role: "admin" })).data![0]!
    expect((await a.admin.client.rpc("resend_invitation", { p_invitation_id: adminInvite.invitation_id })).error?.code).toBe(DENIED)
    expect((await a.admin.client.rpc("cancel_invitation", { p_invitation_id: adminInvite.invitation_id })).error?.code).toBe(DENIED)

    const memberInvite = (await invite(a.owner.client)).data![0]!
    for (const client of [a.member.client, a.client.client, a.outsider.client]) {
      expect((await client.rpc("resend_invitation", { p_invitation_id: memberInvite.invitation_id })).error?.code).toBe(DENIED)
      expect((await client.rpc("cancel_invitation", { p_invitation_id: memberInvite.invitation_id })).error?.code).toBe(DENIED)
    }
    expect((await invitationRow(memberInvite.invitation_id)).status).toBe("pending")
  })

  it("cancels once, quietly again, and won't resend a cancelled invite", async () => {
    const sent = (await invite(a.admin.client)).data![0]!
    expect((await a.admin.client.rpc("cancel_invitation", { p_invitation_id: sent.invitation_id })).error).toBeNull()
    expect((await a.admin.client.rpc("cancel_invitation", { p_invitation_id: sent.invitation_id })).error).toBeNull()
    expect((await invitationRow(sent.invitation_id)).status).toBe("cancelled")
    expect((await a.admin.client.rpc("resend_invitation", { p_invitation_id: sent.invitation_id })).error?.code).toBe(NOT_FOUND)
    expect((await a.anon.rpc("peek_invitation", { p_token: sent.token })).data?.[0]?.state).toBe("unusable")
  })

  it("says not found for an unknown invite", async () => {
    const { error } = await a.owner.client.rpc("cancel_invitation", { p_invitation_id: crypto.randomUUID() })
    expect(error?.code).toBe(NOT_FOUND)
  })
})

describe("peek_invitation", () => {
  it("shows a live invite to anyone holding the token, and nothing for a bad one", async () => {
    const to = email("peek")
    const sent = (await invite(a.owner.client, { to })).data![0]!
    const { data, error } = await a.anon.rpc("peek_invitation", { p_token: sent.token })
    expect(error).toBeNull()
    expect(data?.[0]).toMatchObject({ state: "pending", kind: "member", role: "member", email: to })
    expect(data?.[0]?.workspace_name).toBeTruthy()

    for (const token of ["", "short", "x".repeat(43)]) {
      const bad = await a.anon.rpc("peek_invitation", { p_token: token })
      expect(bad.data).toEqual([
        {
          state: "unusable",
          kind: null,
          role: null,
          email: null,
          workspace_name: null,
          workspace_handle: null,
          inviter_name: null,
          sent_at: null,
          expires_at: null,
        },
      ])
    }
  })

  it("says only 'accepted' once the invite is used (SI-BR-05)", async () => {
    const joiner = await createTestUser("peek-accept")
    const sent = (await invite(a.owner.client, { to: joiner.email })).data![0]!
    expect((await joiner.client.rpc("accept_invitation", { p_token: sent.token })).error).toBeNull()
    const { data } = await a.anon.rpc("peek_invitation", { p_token: sent.token })
    expect(data?.[0]).toMatchObject({ state: "accepted", email: null, workspace_name: null })
  })
})

describe("team_members", () => {
  it("lists the team with emails for staff, and nothing for clients or outsiders", async () => {
    const { data, error } = await a.member.client.rpc("team_members", { p_workspace_id: a.workspaceId })
    expect(error).toBeNull()
    const roles = (data ?? []).map((row) => row.role)
    expect(roles[0]).toBe("owner")
    expect(roles).not.toContain("client")
    expect(data?.find((row) => row.user_id === a.admin.userId)?.email).toBe(a.admin.email)

    for (const client of [a.client.client, a.outsider.client]) {
      const other = await client.rpc("team_members", { p_workspace_id: a.workspaceId })
      expect(other.error).toBeNull()
      expect(other.data).toEqual([])
    }
    expect((await a.anon.rpc("team_members", { p_workspace_id: a.workspaceId })).error?.code).toBe(DENIED)
  })
})

describe("update_member (TM-01)", () => {
  it("lets the Owner promote and demote, and an Admin edit a Member's job title", async () => {
    const person = await createTestAccount("promote")
    await addMember(a.workspaceId, person, "member")

    const up = await a.owner.client.rpc("update_member", {
      p_workspace_id: a.workspaceId,
      p_user_id: person.userId,
      p_role: "admin",
      p_job_title: "Lead",
    })
    expect(up.error).toBeNull()
    expect(await roleOf(a.workspaceId, person.userId)).toBe("admin")

    // An Admin can't touch an Admin, demote or promote (U11-AC-01).
    const byAdmin = await a.admin.client.rpc("update_member", {
      p_workspace_id: a.workspaceId,
      p_user_id: person.userId,
      p_role: "member",
      p_job_title: null as unknown as string,
    })
    expect(byAdmin.error?.code).toBe(DENIED)
    expect(await roleOf(a.workspaceId, person.userId)).toBe("admin")

    const down = await a.owner.client.rpc("update_member", {
      p_workspace_id: a.workspaceId,
      p_user_id: person.userId,
      p_role: "member",
      p_job_title: "Lead",
    })
    expect(down.error).toBeNull()

    const title = await a.admin.client.rpc("update_member", {
      p_workspace_id: a.workspaceId,
      p_user_id: person.userId,
      p_role: "member",
      p_job_title: "Copywriter",
    })
    expect(title.error).toBeNull()
    const promote = await a.admin.client.rpc("update_member", {
      p_workspace_id: a.workspaceId,
      p_user_id: person.userId,
      p_role: "admin",
      p_job_title: "Copywriter",
    })
    expect(promote.error?.code).toBe(DENIED)
    expect(await roleOf(a.workspaceId, person.userId)).toBe("member")
  })

  it("never changes the Owner, and refuses Members", async () => {
    const owner = await a.admin.client.rpc("update_member", {
      p_workspace_id: a.workspaceId,
      p_user_id: a.owner.userId,
      p_role: "member",
      p_job_title: "x",
    })
    expect(owner.error?.code).toBe(DENIED)
    const member = await a.member.client.rpc("update_member", {
      p_workspace_id: a.workspaceId,
      p_user_id: a.admin.userId,
      p_role: "member",
      p_job_title: "x",
    })
    expect(member.error?.code).toBe(DENIED)
    expect(await roleOf(a.workspaceId, a.owner.userId)).toBe("owner")
  })
})

describe("remove_member (TM-01, TM-02, SI-AC-10)", () => {
  it("removes a Member, whose next query then returns nothing", async () => {
    const person = await createTestUser("removed")
    await addMember(a.workspaceId, person, "member")
    const before = await person.client.from("workspaces").select("id").eq("id", a.workspaceId)
    expect(before.data).toHaveLength(1)

    const { data, error } = await a.admin.client.rpc("remove_member", {
      p_workspace_id: a.workspaceId,
      p_user_id: person.userId,
    })
    expect(error).toBeNull()
    expect(data).toBe("member")
    expect(await roleOf(a.workspaceId, person.userId)).toBeNull()

    const after = await person.client.from("workspaces").select("id").eq("id", a.workspaceId)
    expect(after.data).toEqual([])
    const team = await person.client.rpc("team_members", { p_workspace_id: a.workspaceId })
    expect(team.data).toEqual([])
  })

  it("never removes the Owner; Admins can't remove Admins or themselves; Members can't remove anyone", async () => {
    const otherAdmin = await createTestAccount("other-admin")
    await addMember(a.workspaceId, otherAdmin, "admin")
    const attempts: [TestClient, string][] = [
      [a.admin.client, a.owner.userId],
      [a.admin.client, otherAdmin.userId],
      [a.admin.client, a.admin.userId],
      [a.member.client, a.admin.userId],
      [a.outsider.client, a.member.userId],
    ]
    for (const [client, userId] of attempts) {
      const { error } = await client.rpc("remove_member", { p_workspace_id: a.workspaceId, p_user_id: userId })
      expect(error?.code).toBe(DENIED)
    }
    const owner = await a.owner.client.rpc("remove_member", { p_workspace_id: a.workspaceId, p_user_id: a.owner.userId })
    expect(owner.error?.code).toBe(DENIED)
    expect(await roleOf(a.workspaceId, otherAdmin.userId)).toBe("admin")
    expect(await roleOf(a.workspaceId, a.admin.userId)).toBe("admin")

    // The Owner may remove an Admin.
    const ok = await a.owner.client.rpc("remove_member", { p_workspace_id: a.workspaceId, p_user_id: otherAdmin.userId })
    expect(ok.error).toBeNull()
  })

  it("doesn't remove client memberships (portal access is U14)", async () => {
    const { error } = await a.owner.client.rpc("remove_member", { p_workspace_id: a.workspaceId, p_user_id: a.client.userId })
    expect(error?.code).toBe(NOT_FOUND)
  })
})

describe("transfer_ownership (TM-02, U11-AC-03)", () => {
  it("moves ownership to an Admin; the old Owner becomes Admin and loses Owner-only powers", async () => {
    const owner = await createTestUser("xfer-owner")
    const admin = await createTestUser("xfer-admin")
    const member = await createTestAccount("xfer-member")
    const ws = await createTestWorkspace(owner)
    await setTestPlan(ws, "agency")
    await addMember(ws, admin, "admin")
    await addMember(ws, member, "member")

    // Only to an Admin; only by the Owner.
    expect((await owner.client.rpc("transfer_ownership", { p_workspace_id: ws, p_new_owner_id: member.userId })).error?.code).toBe(DENIED)
    expect((await admin.client.rpc("transfer_ownership", { p_workspace_id: ws, p_new_owner_id: admin.userId })).error?.code).toBe(DENIED)

    const { error } = await owner.client.rpc("transfer_ownership", { p_workspace_id: ws, p_new_owner_id: admin.userId })
    expect(error).toBeNull()
    expect(await roleOf(ws, admin.userId)).toBe("owner")
    expect(await roleOf(ws, owner.userId)).toBe("admin")

    // Owner-only actions follow the role.
    const back = await owner.client.rpc("transfer_ownership", { p_workspace_id: ws, p_new_owner_id: owner.userId })
    expect(back.error?.code).toBe(DENIED)
    const promote = await admin.client.rpc("update_member", {
      p_workspace_id: ws,
      p_user_id: member.userId,
      p_role: "admin",
      p_job_title: "",
    })
    expect(promote.error).toBeNull()

    // U11-AC-03 delete half (U12d): the old Owner can't delete, the new one can.
    const name = `RLS ${runId} ${owner.label}`
    const oldDelete = await owner.client.rpc("delete_workspace", { p_workspace_id: ws, p_confirm_name: name })
    expect(oldDelete.error?.code).toBe(DENIED)
    const newDelete = await admin.client.rpc("delete_workspace", { p_workspace_id: ws, p_confirm_name: name })
    expect(newDelete.error).toBeNull()
  })

  it("refuses an Admin who already owns a workspace (SU-BR-08)", async () => {
    // a.admin owns nothing yet; give them a workspace of their own first.
    const owner = await createTestUser("xfer2-owner")
    const ws = await createTestWorkspace(owner)
    const admin = await createTestUser("xfer2-admin")
    await createTestWorkspace(admin)
    await addMember(ws, admin, "admin")

    const { error } = await owner.client.rpc("transfer_ownership", { p_workspace_id: ws, p_new_owner_id: admin.userId })
    expect(error?.code).toBe(DUPLICATE)
    expect(await roleOf(ws, owner.userId)).toBe("owner")
  })
})

describe("accepting a resent invite (SI-AC-07)", () => {
  it("refuses the earlier link and accepts the new one", async () => {
    const joiner = await createTestUser("resent-accept")
    const first = (await invite(a.owner.client, { to: joiner.email })).data![0]!
    const again = (await a.owner.client.rpc("resend_invitation", { p_invitation_id: first.invitation_id })).data![0]!

    expect((await joiner.client.rpc("accept_invitation", { p_token: first.token })).error?.code).toBe(NOT_FOUND)
    const { data, error } = await joiner.client.rpc("accept_invitation", { p_token: again.token })
    expect(error).toBeNull()
    expect(data).toEqual([{ workspace_id: a.workspaceId, role: "member" }])
  })
})
