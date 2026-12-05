import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { adminClient, cleanup, runId } from "../fixtures/factories"
import { ACTOR_NAMES, actors, clientOf, expectRead, expectWriteDenied, type Actors, type ActorName } from "./helpers"

// §5.3 matrix for workspace_handle_history (U06). Any member, clients included,
// reads their workspace's past handles (the U06b redirect); nobody writes them
// directly. Rows are written by the rename flow in U12.

const PERMISSION_DENIED = "42501"

let a: Actors
let historyId: string
const oldHandle = `old-${runId}`

beforeAll(async () => {
  a = await actors()
  const { data, error } = await adminClient()
    .from("workspace_handle_history")
    .insert({ workspace_id: a.workspaceId, handle: oldHandle })
    .select("id")
    .single()
  if (error) throw new Error(`Could not seed handle history: ${error.code}`)
  historyId = data.id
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

async function seededHandle() {
  const { data, error } = await adminClient()
    .from("workspace_handle_history")
    .select("handle")
    .eq("workspace_id", a.workspaceId)
    .eq("id", historyId)
    .single()
  if (error) throw new Error(`Could not read handle history: ${error.code}`)
  return data.handle
}

describe("workspace_handle_history: direct access", () => {
  describe.each(ACTOR_NAMES)("%s", (name) => {
    it(`selects ${String(canRead[name])}`, async () => {
      await expectRead(clientOf(a, name), "workspace_handle_history", { workspace_id: a.workspaceId }, canRead[name])
    })

    it("can't insert", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "workspace_handle_history", {
        op: "insert",
        row: { workspace_id: a.workspaceId, handle: `grab-${runId}` },
      })
      expect(code).toBe(PERMISSION_DENIED)
    })

    it("can't update", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "workspace_handle_history", {
        op: "update",
        set: { handle: `moved-${runId}` },
        match: { id: historyId },
      })
      expect(code).toBe(PERMISSION_DENIED)
      expect(await seededHandle()).toBe(oldHandle)
    })

    it("can't delete", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "workspace_handle_history", {
        op: "delete",
        match: { id: historyId },
      })
      expect(code).toBe(PERMISSION_DENIED)
      expect(await seededHandle()).toBe(oldHandle)
    })
  })
})

it("a past handle belongs to one workspace only", async () => {
  const { error } = await adminClient()
    .from("workspace_handle_history")
    .insert({ workspace_id: a.otherWorkspaceId, handle: oldHandle.toUpperCase() })
  expect(error?.code).toBe("23505")
})
