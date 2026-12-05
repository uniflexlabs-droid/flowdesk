import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { adminClient, cleanup } from "../fixtures/factories"
import { actors, type Actors } from "./helpers"

// set_last_workspace (U06): records the workspace someone last used, for the
// landing rules (PG-02 §4 row 4). Only a workspace they belong to.

let a: Actors

beforeAll(async () => {
  a = await actors()
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

async function lastWorkspace(userId: string) {
  const { data, error } = await adminClient().from("profiles").select("last_workspace_id").eq("id", userId).single()
  if (error) throw new Error(`Could not read the profile: ${error.code}`)
  return data.last_workspace_id
}

describe("set_last_workspace", () => {
  it.each(["owner", "member", "client"] as const)("records it for the %s", async (name) => {
    const { error } = await a[name].client.rpc("set_last_workspace", { p_workspace_id: a.workspaceId })
    expect(error).toBeNull()
    expect(await lastWorkspace(a[name].userId)).toBe(a.workspaceId)
  })

  it("refuses a workspace the caller doesn't belong to", async () => {
    const { error } = await a.outsider.client.rpc("set_last_workspace", { p_workspace_id: a.workspaceId })
    expect(error?.code).toBe("42501")
    expect(await lastWorkspace(a.outsider.userId)).not.toBe(a.workspaceId)
  })

  it("refuses anonymous callers", async () => {
    const { error } = await a.anon.rpc("set_last_workspace", { p_workspace_id: a.workspaceId })
    expect(error?.code).toBe("42501")
  })

  it("clears when the workspace is deleted", async () => {
    await a.outsider.client.rpc("set_last_workspace", { p_workspace_id: a.otherWorkspaceId })
    expect(await lastWorkspace(a.outsider.userId)).toBe(a.otherWorkspaceId)
    // The outsider's workspace is this file's to delete; cleanup() tolerates it being gone.
    const { error } = await adminClient().from("workspaces").delete().eq("id", a.otherWorkspaceId)
    expect(error).toBeNull()
    expect(await lastWorkspace(a.outsider.userId)).toBeNull()
  })
})
