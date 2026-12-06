import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { adminClient, cleanup, createTestUser, createTestWorkspace, type TestUser } from "@/tests/fixtures/factories"

// setLastWorkspace through set_last_workspace on DEV: members only (PG-02 §4 row 4).

vi.mock("server-only", () => ({}))

const { setLastWorkspace } = await import("./set-last-workspace")

let owner: TestUser
let outsider: TestUser
let workspaceId: string

async function lastWorkspaceOf(user: TestUser): Promise<string | null> {
  const { data, error } = await adminClient().from("profiles").select("last_workspace_id").eq("id", user.userId).single()
  if (error) throw new Error(`Could not read profile: ${error.code}`)
  return data.last_workspace_id
}

beforeAll(async () => {
  owner = await createTestUser("last-ws-owner")
  outsider = await createTestUser("last-ws-outsider")
  workspaceId = await createTestWorkspace(owner)
}, 60_000)

afterAll(cleanup)

describe("setLastWorkspace", () => {
  it("remembers a workspace the caller belongs to", async () => {
    await setLastWorkspace(owner.client, workspaceId)
    expect(await lastWorkspaceOf(owner)).toBe(workspaceId)
  })

  it("changes nothing for a workspace the caller isn't in", async () => {
    await setLastWorkspace(outsider.client, workspaceId)
    expect(await lastWorkspaceOf(outsider)).toBeNull()
  })
})
