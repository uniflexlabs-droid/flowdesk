import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { adminClient, cleanup, runId } from "../fixtures/factories"
import { ACTOR_NAMES, actors, clientOf, expectRead, expectWriteDenied, type Actors, type ActorName } from "./helpers"

// §5.3 matrix for workspaces (U06). Any member, clients included, reads the
// row; nobody writes it directly. Creation is create_workspace
// (create-workspace.test.ts); renames and settings arrive in U12.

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
  owner: 1,
  admin: 1,
  member: 1,
  client: 1,
}

async function current() {
  const { data, error } = await adminClient().from("workspaces").select("*").eq("id", a.workspaceId).single()
  if (error) throw new Error(`Could not read the workspace: ${error.code}`)
  return data
}

describe("workspaces: direct access", () => {
  describe.each(ACTOR_NAMES)("%s", (name) => {
    it(`selects ${String(canRead[name])}`, async () => {
      await expectRead(clientOf(a, name), "workspaces", { id: a.workspaceId }, canRead[name])
    })

    it("can't insert", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "workspaces", {
        op: "insert",
        row: { name: "Direct insert", kind: "business", handle: `direct-${runId}`, created_by: a.owner.userId },
      })
      expect(code).toBe(PERMISSION_DENIED)
    })

    it("can't update", async () => {
      const before = await current()
      const code = await expectWriteDenied(clientOf(a, name), "workspaces", {
        op: "update",
        set: { name: "Renamed", handle: `renamed-${runId}` },
        match: { id: a.workspaceId },
      })
      expect(code).toBe(PERMISSION_DENIED)
      const after = await current()
      expect([after.name, after.handle]).toEqual([before.name, before.handle])
    })

    it("can't delete", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "workspaces", {
        op: "delete",
        match: { id: a.workspaceId },
      })
      expect(code).toBe(PERMISSION_DENIED)
      expect((await current()).id).toBe(a.workspaceId)
    })
  })

  it("the outsider sees only their own workspace", async () => {
    const { data, error } = await a.outsider.client.from("workspaces").select("id")
    expect(error).toBeNull()
    expect(data?.map((w) => w.id)).toEqual([a.otherWorkspaceId])
  })
})

describe("handle guard (U06-AC-02), whoever writes the row", () => {
  it("refuses a reserved handle, even from the secret key", async () => {
    const { error } = await adminClient()
      .from("workspaces")
      .update({ handle: "admin" })
      .eq("id", a.workspaceId)
    expect(error?.code).toBe("22023")
    expect((await current()).handle).not.toBe("admin")
  })

  it("refuses a handle another workspace used before", async () => {
    const admin = adminClient()
    const old = `former-${runId}`
    const seeded = await admin
      .from("workspace_handle_history")
      .insert({ workspace_id: a.otherWorkspaceId, handle: old })
    expect(seeded.error).toBeNull()

    const { error } = await admin.from("workspaces").update({ handle: old }).eq("id", a.workspaceId)
    expect(error?.code).toBe("23505")
  })

  it("refuses a handle that isn't lowercase letters, digits and single hyphens", async () => {
    for (const handle of ["Has-Caps", "double--hyphen", "-edge", "ab", "a".repeat(41)]) {
      const { error } = await adminClient().from("workspaces").update({ handle }).eq("id", a.workspaceId)
      expect(error?.code, handle).toBe("23514")
    }
  })

  it("refuses a team size band on a Freelancer workspace and any value outside the list", async () => {
    const admin = adminClient()
    const odd = await admin.from("workspaces").update({ team_size_band: "3-4" }).eq("id", a.workspaceId)
    expect(odd.error?.code).toBe("23514")
    const freelancer = await admin
      .from("workspaces")
      .update({ kind: "freelancer", team_size_band: "2-5" })
      .eq("id", a.workspaceId)
    expect(freelancer.error?.code).toBe("23514")
  })
})
