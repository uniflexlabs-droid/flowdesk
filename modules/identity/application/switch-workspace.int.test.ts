import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import {
  addMember,
  adminClient,
  cleanup,
  createTestUser,
  createTestWorkspace,
  type TestUser,
} from "@/tests/fixtures/factories"

// The account menu on DEV (U09a): the switcher's list and switching itself.
// Switching sets the last workspace only for a workspace the caller is in
// (U09-AC-02) and says NOT_FOUND otherwise, as for one that doesn't exist.

vi.mock("server-only", () => ({}))

const { switchWorkspace } = await import("./switch-workspace")
const { loadAccountMenu } = await import("./load-account-menu")

let owner: TestUser
let otherOwner: TestUser
let outsider: TestUser
let ownWorkspace: { id: string; handle: string }
let otherWorkspace: { id: string; handle: string }

async function handleOf(workspaceId: string): Promise<string> {
  const { data, error } = await adminClient().from("workspaces").select("handle").eq("id", workspaceId).single()
  if (error) throw new Error(`Could not read handle: ${error.code}`)
  return data.handle
}

async function lastWorkspaceOf(user: TestUser): Promise<string | null> {
  const { data, error } = await adminClient().from("profiles").select("last_workspace_id").eq("id", user.userId).single()
  if (error) throw new Error(`Could not read profile: ${error.code}`)
  return data.last_workspace_id
}

function ctx(user: TestUser) {
  return { supabase: user.client, userId: user.userId, requestId: "req-switch-test" }
}

beforeAll(async () => {
  owner = await createTestUser("switch-owner")
  otherOwner = await createTestUser("switch-other-owner")
  outsider = await createTestUser("switch-outsider")
  const ownId = await createTestWorkspace(owner)
  const otherId = await createTestWorkspace(otherOwner)
  ownWorkspace = { id: ownId, handle: await handleOf(ownId) }
  otherWorkspace = { id: otherId, handle: await handleOf(otherId) }
  // The owner is also a client of the other studio.
  await addMember(otherId, owner, "client")
}, 90_000)

afterAll(cleanup)

describe("loadAccountMenu", () => {
  it("lists every workspace the caller belongs to, with the role there", async () => {
    const result = await loadAccountMenu(ctx(owner))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const roles = Object.fromEntries(result.data.workspaces.map((w) => [w.workspaceId, w.role]))
    expect(roles).toEqual({ [ownWorkspace.id]: "owner", [otherWorkspace.id]: "client" })
  })

  it("lists nothing of workspaces the caller isn't in", async () => {
    const result = await loadAccountMenu(ctx(outsider))
    expect(result.ok && result.data.workspaces).toEqual([])
  })
})

describe("switchWorkspace", () => {
  it("opens a workspace the caller belongs to, on their role's page, and remembers it", async () => {
    const result = await switchWorkspace(ctx(owner), { handle: otherWorkspace.handle })
    expect(result).toEqual({ ok: true, data: { path: `/w/${otherWorkspace.handle}/portal` } })
    expect(await lastWorkspaceOf(owner)).toBe(otherWorkspace.id)

    const back = await switchWorkspace(ctx(owner), { handle: ownWorkspace.handle })
    expect(back).toEqual({ ok: true, data: { path: `/w/${ownWorkspace.handle}/dashboard` } })
    expect(await lastWorkspaceOf(owner)).toBe(ownWorkspace.id)
  })

  it("refuses a workspace the caller isn't in, like one that doesn't exist, and sets nothing", async () => {
    const hidden = await switchWorkspace(ctx(outsider), { handle: ownWorkspace.handle })
    const missing = await switchWorkspace(ctx(outsider), { handle: "no-such-workspace-handle" })
    expect(hidden.ok || hidden.error.code).toBe("NOT_FOUND")
    expect(missing.ok || missing.error.code).toBe("NOT_FOUND")
    expect(await lastWorkspaceOf(outsider)).toBeNull()
  })
})
