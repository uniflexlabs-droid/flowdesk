import { randomUUID } from "node:crypto"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { adminClient, cleanup, createTestAccount } from "../fixtures/factories"
import { ACTOR_NAMES, actors, clientOf, expectRead, expectWriteDenied, type Actors, type ActorName } from "./helpers"

// §5.3 matrix for workspace_members (U06, trusted-function only). You read
// your own row; staff read the team; managers also read client memberships.
// Nobody inserts, updates or deletes directly (ID-04, U06-AC-01, SU-AC-10).
// The workspace under test has four memberships: owner, admin, member, client.

const PERMISSION_DENIED = "42501"

let a: Actors

beforeAll(async () => {
  a = await actors()
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

const canRead: Record<ActorName, number | "denied"> = {
  anon: "denied",
  outsider: 0,
  owner: 4,
  admin: 4,
  member: 3,
  client: 1,
}

async function rolesInWorkspace() {
  const { data, error } = await adminClient()
    .from("workspace_members")
    .select("user_id, role")
    .eq("workspace_id", a.workspaceId)
  if (error) throw new Error(`Could not read memberships: ${error.code}`)
  return Object.fromEntries(data.map((m) => [m.user_id, m.role]))
}

describe("workspace_members: direct access", () => {
  describe.each(ACTOR_NAMES)("%s", (name) => {
    it(`selects ${String(canRead[name])}`, async () => {
      await expectRead(clientOf(a, name), "workspace_members", { workspace_id: a.workspaceId }, canRead[name])
    })

    it("can't insert a membership, for themselves or anyone (U06-AC-01)", async () => {
      const self = name === "anon" ? a.outsider.userId : a[name].userId
      const code = await expectWriteDenied(clientOf(a, name), "workspace_members", {
        op: "insert",
        row: { workspace_id: a.otherWorkspaceId, user_id: self, role: "owner" },
      })
      expect(code).toBe(PERMISSION_DENIED)
    })

    it("can't change a role, including their own", async () => {
      const before = await rolesInWorkspace()
      const target = name === "anon" || name === "outsider" ? a.member.userId : a[name].userId
      const code = await expectWriteDenied(clientOf(a, name), "workspace_members", {
        op: "update",
        set: { role: "owner" },
        match: { workspace_id: a.workspaceId, user_id: target },
      })
      expect(code).toBe(PERMISSION_DENIED)
      expect(await rolesInWorkspace()).toEqual(before)
    })

    it("can't delete a membership", async () => {
      const before = await rolesInWorkspace()
      const code = await expectWriteDenied(clientOf(a, name), "workspace_members", {
        op: "delete",
        match: { workspace_id: a.workspaceId, user_id: a.member.userId },
      })
      expect(code).toBe(PERMISSION_DENIED)
      expect(await rolesInWorkspace()).toEqual(before)
    })
  })

  it("staff see the team but not the client; the client sees only themselves", async () => {
    const member = await a.member.client.from("workspace_members").select("user_id").eq("workspace_id", a.workspaceId)
    expect(member.data?.map((m) => m.user_id)).not.toContain(a.client.userId)

    const client = await a.client.client.from("workspace_members").select("user_id, client_id")
    expect(client.data).toEqual([{ user_id: a.client.userId, client_id: a.clientId }])
  })
})

describe("membership rules held by the database", () => {
  it("allows only one Owner per workspace", async () => {
    const extra = await createTestAccount("second-owner")
    const { error } = await adminClient()
      .from("workspace_members")
      .insert({ workspace_id: a.workspaceId, user_id: extra.userId, role: "owner" })
    expect(error?.code).toBe("23505")
  })

  it("allows one owned workspace per account (SU-BR-08)", async () => {
    const { error } = await adminClient()
      .from("workspace_members")
      .insert({ workspace_id: a.otherWorkspaceId, user_id: a.owner.userId, role: "owner" })
    expect(error?.code).toBe("23505")
  })

  it("requires a client ID for a client membership and refuses one for staff", async () => {
    const person = await createTestAccount("shape")
    const admin = adminClient()
    const noClient = await admin
      .from("workspace_members")
      .insert({ workspace_id: a.workspaceId, user_id: person.userId, role: "client" })
    expect(noClient.error?.code).toBe("23514")
    const staffWithClient = await admin
      .from("workspace_members")
      .insert({ workspace_id: a.workspaceId, user_id: person.userId, role: "member", client_id: randomUUID() })
    expect(staffWithClient.error?.code).toBe("23514")
  })
})
