import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { adminClient, cleanup, createTestUser, createTestWorkspace, forgetWorkspace } from "../fixtures/factories"
import { ACTOR_NAMES, actors, clientOf, expectRead, expectWriteDenied, type Actors } from "./helpers"

// ---------------------------------------------------------------------------
// The §5.3 database security matrix, applied here to audit_log (U04-AC-03).
//
// To cover a new table, copy this file to tests/rls/<table>.test.ts and:
//   1. Keep beforeAll/afterAll: actors() makes fresh users and a workspace per
//      file; cleanup() deletes them (and, by cascade, their rows).
//   2. Seed rows the way the app writes them (as the right actor, or through
//      the trusted function), never with the admin client unless that's the
//      real path. The admin client is for setup and for checking results.
//   3. Fill the expected outcome per actor and operation from §3.2's pattern
//      for the table and the role matrix in §3.5: a row count for select, or
//      "denied"; and for each write either the allowed change or
//      expectWriteDenied, followed by an admin-client check that nothing moved.
//   4. Add the actors your unit introduces (member on/off the project from
//      U17, client B from U13) to helpers.ts and to the table.
//   5. Test trusted functions for allowed roles, refused roles, bad input and
//      running twice.
// ---------------------------------------------------------------------------

const PERMISSION_DENIED = "42501"

let a: Actors
let seededId: string

beforeAll(async () => {
  a = await actors()
  // Seed one entry the only way staff can: write_audit, as the Owner.
  const { data, error } = await a.owner.client.rpc("write_audit", {
    p_workspace_id: a.workspaceId,
    p_action: "workspace_checked",
    p_entity_type: "workspace",
    p_entity_id: a.workspaceId,
    p_summary: { note: "seed" },
    p_request_id: "req-u04-template",
  })
  if (error) throw new Error(`Seeding audit_log failed: ${error.code} ${error.message}`)
  seededId = data
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

async function seededRow() {
  const { data, error } = await adminClient()
    .from("audit_log")
    .select("*")
    .eq("workspace_id", a.workspaceId)
    .eq("id", seededId)
    .single()
  if (error) throw new Error(`Could not read the seeded row: ${error.code}`)
  return data
}

describe("audit_log: direct access (every actor, including the Owner, is refused)", () => {
  describe.each(ACTOR_NAMES)("%s", (name) => {
    it("can't select", async () => {
      await expectRead(clientOf(a, name), "audit_log", { workspace_id: a.workspaceId }, "denied")
    })

    it("can't insert", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "audit_log", {
        op: "insert",
        row: { workspace_id: a.workspaceId, action: "invoice_forged", entity_type: "invoice" },
      })
      expect(code).toBe(PERMISSION_DENIED)
    })

    it("can't update", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "audit_log", {
        op: "update",
        set: { action: "workspace_rewritten" },
        match: { id: seededId },
      })
      expect(code).toBe(PERMISSION_DENIED)
      expect((await seededRow()).action).toBe("workspace_checked")
    })

    it("can't delete", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "audit_log", {
        op: "delete",
        match: { id: seededId },
      })
      expect(code).toBe(PERMISSION_DENIED)
      expect((await seededRow()).id).toBe(seededId)
    })
  })

  it("the secret-key client can't update or delete either", async () => {
    const admin = adminClient()
    const update = await admin
      .from("audit_log")
      .update({ action: "workspace_rewritten" })
      .eq("workspace_id", a.workspaceId)
      .eq("id", seededId)
    expect(update.error?.code).toBe(PERMISSION_DENIED)
    const remove = await admin.from("audit_log").delete().eq("workspace_id", a.workspaceId).eq("id", seededId)
    expect(remove.error?.code).toBe(PERMISSION_DENIED)
    expect((await seededRow()).action).toBe("workspace_checked")
  })

  // The checks above stop at the missing grants. This one runs as the table
  // owner, which has every privilege, so only the append-only trigger can refuse.
  it("the append-only trigger refuses update and delete, even for the table owner", async () => {
    const { data, error } = await adminClient().rpc("audit_log_guard_check", { p_id: seededId })
    expect(error).toBeNull()
    expect(data).toEqual({
      update: "audit_log is append-only (update refused)",
      delete: "audit_log is append-only (delete refused)",
    })
    expect((await seededRow()).action).toBe("workspace_checked")
  })

  it.each(["anon", "owner"] as const)("the trigger check can't be called by the %s", async (name) => {
    const { data, error } = await clientOf(a, name).rpc("audit_log_guard_check", { p_id: seededId })
    expect(data).toBeNull()
    expect(error?.code).toBe(PERMISSION_DENIED)
  })
})

describe("write_audit (staff only, actor is always the caller)", () => {
  it.each(["owner", "admin", "member"] as const)("records an entry for the %s, as them", async (name) => {
    const { data, error } = await a[name].client.rpc("write_audit", {
      p_workspace_id: a.workspaceId,
      p_action: "task_completed",
      p_entity_type: "task",
    })
    expect(error).toBeNull()

    const row = await adminClient()
      .from("audit_log")
      .select("actor_id, action, entity_type, summary")
      .eq("workspace_id", a.workspaceId)
      .eq("id", data as string)
      .single()
    expect(row.data).toEqual({ actor_id: a[name].userId, action: "task_completed", entity_type: "task", summary: {} })
  })

  it("has no way to name another actor", async () => {
    const { data, error } = await a.member.client.rpc("write_audit", {
      p_workspace_id: a.workspaceId,
      p_action: "task_completed",
      p_entity_type: "task",
      // The function has no actor parameter, on purpose: PostgREST finds no match.
      p_actor_id: a.owner.userId,
    })
    expect(data).toBeNull()
    expect(error).not.toBeNull()
  })

  it("refuses an outsider", async () => {
    const { data, error } = await a.outsider.client.rpc("write_audit", {
      p_workspace_id: a.workspaceId,
      p_action: "task_completed",
      p_entity_type: "task",
    })
    expect(data).toBeNull()
    expect(error?.code).toBe(PERMISSION_DENIED)
  })

  it("refuses a client-role member of the workspace", async () => {
    const { data, error } = await a.client.client.rpc("write_audit", {
      p_workspace_id: a.workspaceId,
      p_action: "task_completed",
      p_entity_type: "task",
    })
    expect(data).toBeNull()
    expect(error?.code).toBe(PERMISSION_DENIED)
  })

  it("refuses anonymous callers", async () => {
    const { data, error } = await a.anon.rpc("write_audit", {
      p_workspace_id: a.workspaceId,
      p_action: "task_completed",
      p_entity_type: "task",
    })
    expect(data).toBeNull()
    expect(error?.code).toBe(PERMISSION_DENIED)
  })

  it.each([
    ["an action that isn't object_action", { p_action: "Completed" }],
    ["an entity type that isn't snake_case", { p_entity_type: "Task Item" }],
    ["a summary that isn't an object", { p_summary: [1, 2] }],
  ])("refuses %s", async (_case, override) => {
    const { data, error } = await a.owner.client.rpc("write_audit", {
      p_workspace_id: a.workspaceId,
      p_action: "task_completed",
      p_entity_type: "task",
      ...override,
    })
    expect(data).toBeNull()
    expect(error?.code).toBe("22023")
  })
})

describe("write_audit_system (secret key only, no actor)", () => {
  it("records an entry with a null actor", async () => {
    const { data, error } = await adminClient().rpc("write_audit_system", {
      p_workspace_id: a.workspaceId,
      p_action: "invoice_reminded",
      p_entity_type: "invoice",
    })
    expect(error).toBeNull()
    const row = await adminClient()
      .from("audit_log")
      .select("actor_id")
      .eq("workspace_id", a.workspaceId)
      .eq("id", data as string)
      .single()
    expect(row.data?.actor_id).toBeNull()
  })

  it.each(["anon", "owner"] as const)("refuses the %s", async (name) => {
    const { data, error } = await clientOf(a, name).rpc("write_audit_system", {
      p_workspace_id: a.workspaceId,
      p_action: "invoice_reminded",
      p_entity_type: "invoice",
    })
    expect(data).toBeNull()
    expect(error?.code).toBe(PERMISSION_DENIED)
  })
})

describe("audit_log rows go with their workspace", () => {
  it("deleting the workspace removes its entries", async () => {
    // A fresh owner: create_workspace returns an account's one owned workspace (SU-BR-08).
    const owner = await createTestUser("solo")
    const workspaceId = await createTestWorkspace(owner)
    const written = await owner.client.rpc("write_audit", {
      p_workspace_id: workspaceId,
      p_action: "workspace_checked",
      p_entity_type: "workspace",
    })
    expect(written.error).toBeNull()

    const admin = adminClient()
    const deleted = await admin.from("workspaces").delete().eq("id", workspaceId)
    expect(deleted.error).toBeNull()
    forgetWorkspace(workspaceId)

    const left = await admin.from("audit_log").select("id").eq("workspace_id", workspaceId)
    expect(left.error).toBeNull()
    expect(left.data).toEqual([])
  })
})
