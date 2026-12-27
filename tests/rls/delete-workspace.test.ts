import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  addMember,
  adminClient,
  cleanup,
  createTestInvitation,
  createTestUser,
  createTestWorkspace,
  runId,
  type TestClient,
} from "../fixtures/factories"
import { actors, expectRead, type Actors } from "./helpers"

// U12d (docs/specs/U12d-delete-workspace.md): delete_workspace (Owner only,
// type-to-confirm), the backstop triggers, purge_deleted_workspaces and
// U12-AC-05: unreachable for everyone at once, purged after 30 days, handles
// reserved for good (ST-04).

const DENIED = "42501"
const BAD_INPUT = "22023"
const NOT_FOUND = "P0002"
const DAY_MS = 24 * 60 * 60 * 1000

let a: Actors
let name: string
let inviteToken: string

const admin = () => adminClient()

async function workspaceRow(id: string) {
  const { data, error } = await admin()
    .from("workspaces")
    .select("id, name, handle, deleted_at, purge_after, deleted_by")
    .eq("id", id)
    .maybeSingle()
  if (error) throw new Error(`Could not read the workspace: ${error.code}`)
  return data
}

const deleteAs = (client: TestClient, workspaceId: string, confirm: string | null) =>
  client.rpc("delete_workspace", { p_workspace_id: workspaceId, p_confirm_name: confirm as string })

beforeAll(async () => {
  a = await actors()
  name = (await workspaceRow(a.workspaceId))!.name
  inviteToken = (
    await createTestInvitation(a.workspaceId, {
      kind: "member",
      email: `u12d-${runId}@example.test`,
      role: "member",
      invitedBy: a.owner.userId,
    })
  ).token
  // Everyone's last workspace is this one, so the delete must clear it.
  await admin()
    .from("profiles")
    .update({ last_workspace_id: a.workspaceId })
    .in("id", [a.owner.userId, a.admin.userId, a.member.userId, a.client.userId])
}, 90_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

describe("delete_workspace (ST-01, U12-AC-05)", () => {
  it("refuses everyone but the Owner", async () => {
    for (const client of [a.admin.client, a.member.client, a.client.client, a.outsider.client, a.anon]) {
      const { error } = await deleteAs(client, a.workspaceId, name)
      expect(error?.code).toBe(DENIED)
    }
    expect((await workspaceRow(a.workspaceId))!.deleted_at).toBeNull()
  })

  it("refuses a missing or wrong name", async () => {
    for (const confirm of [null, "", "Wrong name", name.toUpperCase()]) {
      const { error } = await deleteAs(a.owner.client, a.workspaceId, confirm)
      expect(error?.code).toBe(BAD_INPUT)
    }
    expect((await workspaceRow(a.workspaceId))!.deleted_at).toBeNull()
  })

  it("deletes with the name typed, ignoring spaces around it, and sets the purge date 30 days on", async () => {
    const { error } = await deleteAs(a.owner.client, a.workspaceId, `  ${name} `)
    expect(error).toBeNull()

    const row = (await workspaceRow(a.workspaceId))!
    expect(row.deleted_by).toBe(a.owner.userId)
    expect(new Date(row.purge_after!).getTime() - new Date(row.deleted_at!).getTime()).toBe(30 * DAY_MS)
  })

  it("leaves nothing readable for its former Owner, Admin, Member or client", async () => {
    for (const client of [a.owner.client, a.admin.client, a.member.client, a.client.client]) {
      for (const table of [
        "workspaces",
        "workspace_settings",
        "workspace_payment_details",
        "workspace_members",
        "invitations",
        "workspace_handle_history",
      ] as const) {
        await expectRead(client, table, table === "workspaces" ? { id: a.workspaceId } : { workspace_id: a.workspaceId }, 0)
      }
      const team = await client.rpc("team_members", { p_workspace_id: a.workspaceId })
      expect(team.error).toBeNull()
      expect(team.data).toEqual([])
    }
  })

  it("ends every membership and pending invite, and clears last-workspace pointers", async () => {
    const members = await admin().from("workspace_members").select("user_id").eq("workspace_id", a.workspaceId)
    expect(members.data).toEqual([])
    const invites = await admin().from("invitations").select("id").eq("workspace_id", a.workspaceId)
    expect(invites.data).toEqual([])
    const profiles = await admin()
      .from("profiles")
      .select("last_workspace_id")
      .in("id", [a.owner.userId, a.admin.userId, a.member.userId, a.client.userId])
    expect(profiles.data?.map((p) => p.last_workspace_id)).toEqual([null, null, null, null])
  })

  it("kills the pending invite's link", async () => {
    const peek = await a.anon.rpc("peek_invitation", { p_token: inviteToken })
    expect(peek.data?.[0]?.state).toBe("unusable")
    const accept = await a.outsider.client.rpc("accept_invitation", { p_token: inviteToken })
    expect(accept.error?.code).toBe(NOT_FOUND)
  })

  it("writes one audit entry with the counts", async () => {
    const { data } = await admin()
      .from("audit_log")
      .select("actor_id, entity_type, entity_id, summary")
      .eq("workspace_id", a.workspaceId)
      .eq("action", "workspace_deleted")
    expect(data).toEqual([
      {
        actor_id: a.owner.userId,
        entity_type: "workspace",
        entity_id: a.workspaceId,
        summary: { staff: 3, clients: 1, pending_invites: 1 },
      },
    ])
  })

  it("can't be deleted twice", async () => {
    const { error } = await deleteAs(a.owner.client, a.workspaceId, name)
    expect(error?.code).toBe(DENIED)
  })

  it("never takes a new member or invite, even through the secret key", async () => {
    const late = await createTestUser("u12d-late")
    await expect(addMember(a.workspaceId, late, "member")).rejects.toThrow(DENIED)
    await expect(
      createTestInvitation(a.workspaceId, { kind: "member", email: `u12d-late-${runId}@example.test`, role: "member" }),
    ).rejects.toThrow(DENIED)
  })

  it("lets the former Owner start a new workspace at once", async () => {
    const { data, error } = await a.owner.client.rpc("create_workspace", {
      p_name: `RLS ${runId} owner again`,
      p_kind: "freelancer",
    })
    expect(error).toBeNull()
    expect(data).not.toBe(a.workspaceId)
  })
})

describe("purge_deleted_workspaces (U12-AC-05, ST-04)", () => {
  it("is the secret key's only", async () => {
    for (const client of [a.owner.client, a.anon]) {
      const { error } = await client.rpc("purge_deleted_workspaces", {})
      expect(error?.code).toBe(DENIED)
    }
  })

  it("purges a workspace whose 30 days are up, with its rows, and reserves its handles; leaves one not yet due", async () => {
    const dueOwner = await createTestUser("u12d-due")
    const laterOwner = await createTestUser("u12d-later")
    const due = await createTestWorkspace(dueOwner)
    const later = await createTestWorkspace(laterOwner)

    // A past handle, so the purge has history to reserve too.
    const oldHandle = (await workspaceRow(due))!.handle
    const moved = await dueOwner.client.rpc("change_workspace_handle", {
      p_workspace_id: due,
      p_handle: `u12d-${runId}-moved`,
    })
    expect(moved.error).toBeNull()
    const newHandle = moved.data!

    for (const [owner, id] of [
      [dueOwner, due],
      [laterOwner, later],
    ] as const) {
      const { error } = await deleteAs(owner.client, id, (await workspaceRow(id))!.name)
      expect(error).toBeNull()
    }
    // Backdate one, so it's due now without purging anyone else's fresh deletes.
    const backdated = await admin()
      .from("workspaces")
      .update({ deleted_at: new Date(Date.now() - 31 * DAY_MS).toISOString(), purge_after: new Date(Date.now() - DAY_MS).toISOString() })
      .eq("id", due)
    expect(backdated.error).toBeNull()

    const { data, error } = await admin().rpc("purge_deleted_workspaces", {})
    expect(error).toBeNull()
    expect(data?.map((row) => row.workspace_id)).toContain(due)
    expect(data?.map((row) => row.workspace_id)).not.toContain(later)

    expect(await workspaceRow(due)).toBeNull()
    expect(await workspaceRow(later)).not.toBeNull()
    for (const table of ["workspace_settings", "workspace_payment_details", "subscriptions", "audit_log"] as const) {
      const rows = await admin().from(table).select("workspace_id").eq("workspace_id", due)
      expect(rows.error).toBeNull()
      expect(rows.data, table).toEqual([])
    }

    // Neither handle can go to another workspace.
    const taker = await createTestUser("u12d-taker")
    const takerWs = await createTestWorkspace(taker)
    for (const handle of [oldHandle, newHandle] as string[]) {
      const { error: takeError } = await taker.client.rpc("change_workspace_handle", {
        p_workspace_id: takerWs,
        p_handle: handle,
      })
      expect(takeError?.code, handle).toBe(BAD_INPUT)
    }
  })

  it("does nothing on a second run", async () => {
    const { data, error } = await admin().rpc("purge_deleted_workspaces", { p_now: new Date(Date.now() - 365 * DAY_MS).toISOString() })
    expect(error).toBeNull()
    expect(data).toEqual([])
  })
})
