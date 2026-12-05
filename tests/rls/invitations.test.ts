import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { adminClient, cleanup, createTestInvitation, runId } from "../fixtures/factories"
import { ACTOR_NAMES, actors, clientOf, expectRead, expectWriteDenied, type Actors, type ActorName } from "./helpers"

// §5.3 matrix for invitations (U06). Owner and Admin read them; nobody writes
// them directly (ID-04). Creating, resending and cancelling are manager use
// cases (U11, U14); accepting is accept_invitation (accept-invitation.test.ts).

const PERMISSION_DENIED = "42501"

let a: Actors
let inviteId: string

beforeAll(async () => {
  a = await actors()
  ;({ id: inviteId } = await createTestInvitation(a.workspaceId, {
    kind: "member",
    email: `invitee+${runId}@example.com`,
    role: "member",
    invitedBy: a.owner.userId,
  }))
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

const canRead: Record<ActorName, number | "denied"> = {
  anon: "denied",
  outsider: 0,
  owner: 1,
  admin: 1,
  member: 0,
  client: 0,
}

async function seeded() {
  const { data, error } = await adminClient()
    .from("invitations")
    .select("role, status")
    .eq("workspace_id", a.workspaceId)
    .eq("id", inviteId)
    .single()
  if (error) throw new Error(`Could not read the invitation: ${error.code}`)
  return data
}

describe("invitations: direct access", () => {
  describe.each(ACTOR_NAMES)("%s", (name) => {
    it(`selects ${String(canRead[name])}`, async () => {
      await expectRead(clientOf(a, name), "invitations", { workspace_id: a.workspaceId }, canRead[name])
    })

    it("can't insert", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "invitations", {
        op: "insert",
        row: {
          workspace_id: a.workspaceId,
          kind: "member",
          email: `forged+${runId}@example.com`,
          role: "admin",
          token_hash: "0".repeat(64),
        },
      })
      expect(code).toBe(PERMISSION_DENIED)
    })

    it("can't update the role or status", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "invitations", {
        op: "update",
        set: { role: "admin", status: "cancelled" },
        match: { id: inviteId },
      })
      expect(code).toBe(PERMISSION_DENIED)
      expect(await seeded()).toEqual({ role: "member", status: "pending" })
    })

    it("can't delete", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "invitations", {
        op: "delete",
        match: { id: inviteId },
      })
      expect(code).toBe(PERMISSION_DENIED)
      expect(await seeded()).toEqual({ role: "member", status: "pending" })
    })
  })
})

describe("invitation rules held by the database", () => {
  it("allows one pending invite per email, kind and workspace, whatever the case (SI-BR-04)", async () => {
    await expect(
      createTestInvitation(a.workspaceId, { kind: "member", email: `INVITEE+${runId}@Example.com`, role: "admin" }),
    ).rejects.toThrow(/23505/)
  })

  it("lets an accepted or cancelled invite sit beside a new pending one", async () => {
    const email = `again+${runId}@example.com`
    await createTestInvitation(a.workspaceId, { kind: "member", email, role: "member", status: "cancelled" })
    await expect(createTestInvitation(a.workspaceId, { kind: "member", email, role: "member" })).resolves.toBeTruthy()
  })

  it.each([
    ["a member invite for the client role", { kind: "member", role: "client" }],
    ["a member invite for the owner role", { kind: "member", role: "owner" }],
    ["a client invite for a staff role", { kind: "client", role: "member" }],
  ] as const)("refuses %s", async (_case, shape) => {
    await expect(
      createTestInvitation(a.workspaceId, { ...shape, email: `shape+${runId}-${shape.role}@example.com` }),
    ).rejects.toThrow(/23514/)
  })

  it("stores only the token's hash", async () => {
    const { id, token } = await createTestInvitation(a.workspaceId, {
      kind: "member",
      email: `hash+${runId}@example.com`,
      role: "member",
    })
    const { data } = await adminClient()
      .from("invitations")
      .select("*")
      .eq("workspace_id", a.workspaceId)
      .eq("id", id)
      .single()
    expect(JSON.stringify(data)).not.toContain(token)
    expect(data?.token_hash).toMatch(/^[0-9a-f]{64}$/)
  })
})
