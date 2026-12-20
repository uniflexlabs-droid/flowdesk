import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  adminClient,
  cleanup,
  createTestInvitation,
  createTestUser,
  createTestWorkspace,
  setTestPlan,
  type TestUser,
} from "../fixtures/factories"
import { actors, type Actors } from "./helpers"

// accept_invitation (U06, ID-03, SI-BR-01, SI-BR-05–07, SI-AC-08, SI-AC-11).
// Invites are inserted by the fixture, so any shape can be set up (invite_member
// is tested in team-invites.test.ts; client invites arrive in U14). Not testable here: an unconfirmed email, because DEV refuses password
// sign-in until the email is confirmed; the function checks it all the same.

const INVALID = "P0002"
const PERMISSION_DENIED = "42501"

let a: Actors
let staleUser: TestUser | undefined

beforeAll(async () => {
  a = await actors()
  // Room for every member this file adds: a Business workspace trials Studio
  // (5 seats) and the actors already use 3. Seat limits are tested below.
  await setTestPlan(a.workspaceId, "agency")
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

async function membership(user: TestUser) {
  const { data, error } = await adminClient()
    .from("workspace_members")
    .select("role, client_id, job_title")
    .eq("workspace_id", a.workspaceId)
    .eq("user_id", user.userId)
  if (error) throw new Error(`Could not read memberships: ${error.code}`)
  return data
}

async function invite(id: string) {
  const { data, error } = await adminClient()
    .from("invitations")
    .select("status, accepted_by, accepted_at")
    .eq("workspace_id", a.workspaceId)
    .eq("id", id)
    .single()
  if (error) throw new Error(`Could not read the invitation: ${error.code}`)
  return data
}

describe("accept_invitation", () => {
  it("joins the invited email with the invite's role and job title, and closes the invite", async () => {
    const user = await createTestUser("joiner")
    const { id, token } = await createTestInvitation(a.workspaceId, {
      kind: "member",
      email: user.email,
      role: "admin",
      jobTitle: "Designer",
    })

    const { data, error } = await user.client.rpc("accept_invitation", { p_token: token })
    expect(error).toBeNull()
    expect(data).toEqual([{ workspace_id: a.workspaceId, role: "admin" }])
    expect(await membership(user)).toEqual([{ role: "admin", client_id: null, job_title: "Designer" }])
    expect(await invite(id)).toMatchObject({ status: "accepted", accepted_by: user.userId })
  })

  it("matches the email whatever its case", async () => {
    const user = await createTestUser("case")
    const { token } = await createTestInvitation(a.workspaceId, {
      kind: "member",
      email: user.email.toUpperCase(),
      role: "member",
    })
    const { error } = await user.client.rpc("accept_invitation", { p_token: token })
    expect(error).toBeNull()
    expect(await membership(user)).toHaveLength(1)
  })

  it("links a client invite to its client", async () => {
    const user = await createTestUser("portal")
    const { token } = await createTestInvitation(a.workspaceId, {
      kind: "client",
      email: user.email,
      role: "client",
      clientId: a.clientId,
    })
    const { data, error } = await user.client.rpc("accept_invitation", { p_token: token })
    expect(error).toBeNull()
    expect(data).toEqual([{ workspace_id: a.workspaceId, role: "client" }])
    expect(await membership(user)).toEqual([{ role: "client", client_id: a.clientId, job_title: null }])
  })

  it("gives one membership when accepted twice or in parallel (SI-AC-08)", async () => {
    const user = await createTestUser("twice")
    const { token } = await createTestInvitation(a.workspaceId, { kind: "member", email: user.email, role: "member" })

    const parallel = await Promise.all([1, 2, 3].map(() => user.client.rpc("accept_invitation", { p_token: token })))
    for (const call of parallel) {
      expect(call.error).toBeNull()
      expect(call.data).toEqual([{ workspace_id: a.workspaceId, role: "member" }])
    }
    const again = await user.client.rpc("accept_invitation", { p_token: token })
    expect(again.error).toBeNull()
    expect(await membership(user)).toHaveLength(1)
  })

  it("refuses a different email, and the invite still works for the right one (SI-BR-01)", async () => {
    const invitee = await createTestUser("invitee")
    const { id, token } = await createTestInvitation(a.workspaceId, {
      kind: "member",
      email: invitee.email,
      role: "member",
    })

    const wrong = await a.outsider.client.rpc("accept_invitation", { p_token: token })
    expect(wrong.data).toBeNull()
    expect(wrong.error?.code).toBe(PERMISSION_DENIED)
    expect(await invite(id)).toMatchObject({ status: "pending", accepted_by: null })

    const right = await invitee.client.rpc("accept_invitation", { p_token: token })
    expect(right.error).toBeNull()
  })

  it("refuses a used link for anyone else (SI-BR-05)", async () => {
    const first = await createTestUser("first")
    const { token } = await createTestInvitation(a.workspaceId, { kind: "member", email: first.email, role: "member" })
    expect((await first.client.rpc("accept_invitation", { p_token: token })).error).toBeNull()

    const reuse = await a.outsider.client.rpc("accept_invitation", { p_token: token })
    expect(reuse.error?.code).toBe(INVALID)
  })

  it.each([
    ["expired", { expiresAt: new Date(Date.now() - 60_000) }],
    ["cancelled", { status: "cancelled" as const }],
  ])("refuses an %s invite", async (_case, extra) => {
    // One user for both cases: neither creates a membership.
    staleUser ??= await createTestUser("stale")
    const user = staleUser
    const { token } = await createTestInvitation(a.workspaceId, {
      kind: "member",
      email: user.email,
      role: "member",
      ...extra,
    })
    const { data, error } = await user.client.rpc("accept_invitation", { p_token: token })
    expect(data).toBeNull()
    expect(error?.code).toBe(INVALID)
    expect(await membership(user)).toEqual([])
  })

  it.each([
    ["an unknown token", "x".repeat(43)],
    ["a short token", "abc"],
  ])("refuses %s with the same error", async (_case, token) => {
    const { error } = await a.outsider.client.rpc("accept_invitation", { p_token: token })
    expect(error?.code).toBe(INVALID)
  })

  it("keeps an existing member's role and closes the invite", async () => {
    const { id, token } = await createTestInvitation(a.workspaceId, {
      kind: "member",
      email: a.member.email,
      role: "admin",
    })
    const { data, error } = await a.member.client.rpc("accept_invitation", { p_token: token })
    expect(error).toBeNull()
    expect(data).toEqual([{ workspace_id: a.workspaceId, role: "member" }])
    expect(await membership(a.member)).toEqual([{ role: "member", client_id: null, job_title: null }])
    expect((await invite(id)).status).toBe("accepted")
  })

  it("takes the role from the invite only (SI-AC-11)", async () => {
    const user = await createTestUser("tamper")
    const { token } = await createTestInvitation(a.workspaceId, { kind: "member", email: user.email, role: "member" })

    const tampered = await user.client.rpc("accept_invitation", { p_token: token, p_role: "owner" } as never)
    expect(tampered.data).toBeNull()
    expect(tampered.error).not.toBeNull()
    expect(await membership(user)).toEqual([])

    const { data } = await user.client.rpc("accept_invitation", { p_token: token })
    expect(data).toEqual([{ workspace_id: a.workspaceId, role: "member" }])
  })

  it("refuses anonymous callers", async () => {
    const { data, error } = await a.anon.rpc("accept_invitation", { p_token: "x".repeat(43) })
    expect(data).toBeNull()
    expect(error?.code).toBe(PERMISSION_DENIED)
  })
})

describe("accept_invitation seat check (ID-03, U10)", () => {
  const NO_SEATS = "53400"

  it("refuses a member invite when the seats are full, accepts a client invite, and works again with a free seat", async () => {
    // A Freelancer workspace trials Solo: one seat, which the Owner uses.
    const owner = await createTestUser("seat-owner")
    const workspaceId = await createTestWorkspace(owner, "freelancer")
    const joiner = await createTestUser("seat-joiner")
    const client = await createTestUser("seat-client")

    const memberInvite = await createTestInvitation(workspaceId, { kind: "member", email: joiner.email, role: "member" })
    const refused = await joiner.client.rpc("accept_invitation", { p_token: memberInvite.token })
    expect(refused.data).toBeNull()
    expect(refused.error?.code).toBe(NO_SEATS)
    const none = await adminClient()
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", workspaceId)
      .eq("user_id", joiner.userId)
    expect(none.data).toEqual([])
    const still = await adminClient()
      .from("invitations")
      .select("status")
      .eq("workspace_id", workspaceId)
      .eq("id", memberInvite.id)
      .single()
    expect(still.data?.status).toBe("pending")

    // Clients never use a seat.
    const clientInvite = await createTestInvitation(workspaceId, { kind: "client", email: client.email, role: "client" })
    const joinedAsClient = await client.client.rpc("accept_invitation", { p_token: clientInvite.token })
    expect(joinedAsClient.error).toBeNull()
    expect(joinedAsClient.data).toEqual([{ workspace_id: workspaceId, role: "client" }])

    // Studio has 5 seats: the same invite now works.
    await setTestPlan(workspaceId, "studio")
    const accepted = await joiner.client.rpc("accept_invitation", { p_token: memberInvite.token })
    expect(accepted.error).toBeNull()
    expect(accepted.data).toEqual([{ workspace_id: workspaceId, role: "member" }])

    // A repeat by the same person returns the membership, without a seat check.
    await setTestPlan(workspaceId, "free")
    const repeat = await joiner.client.rpc("accept_invitation", { p_token: memberInvite.token })
    expect(repeat.error).toBeNull()
    expect(repeat.data).toEqual([{ workspace_id: workspaceId, role: "member" }])
  })
})
