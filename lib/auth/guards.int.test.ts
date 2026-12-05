import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import {
  addMember,
  adminClient,
  cleanup,
  createTestUser,
  createTestWorkspace,
  runId,
  type TestUser,
} from "@/tests/fixtures/factories"

// loadMembership against DEV with real sessions: the database policies decide
// what each actor sees (mvp-plan §2.6, SI-BR-10, SI-AC-10).

vi.mock("server-only", () => ({}))
vi.mock("@/lib/server", () => ({ createClient: vi.fn() }))

const { loadMembership } = await import("@/lib/auth/guards")

let owner: TestUser
let member: TestUser
let client: TestUser
let outsider: TestUser
let workspaceId: string
let handle: string
const oldHandle = `old-${runId}`
const clientId = crypto.randomUUID()

beforeAll(async () => {
  owner = await createTestUser("guard-owner")
  member = await createTestUser("guard-member")
  client = await createTestUser("guard-client")
  outsider = await createTestUser("guard-outsider")
  workspaceId = await createTestWorkspace(owner)
  await addMember(workspaceId, member, "member", { jobTitle: "Designer" })
  await addMember(workspaceId, client, "client", { clientId })

  const admin = adminClient()
  const ws = await admin.from("workspaces").select("handle").eq("id", workspaceId).single()
  if (ws.error) throw new Error(`Could not read handle: ${ws.error.code}`)
  handle = ws.data.handle
  // Handle rename arrives in U12; a past handle is seeded directly.
  const past = await admin.from("workspace_handle_history").insert({ workspace_id: workspaceId, handle: oldHandle })
  if (past.error) throw new Error(`Could not seed handle history: ${past.error.code}`)
})

afterAll(cleanup)

describe("loadMembership", () => {
  it("returns the workspace and Owner role", async () => {
    const lookup = await loadMembership(owner.client, owner.userId, handle)
    expect(lookup).toMatchObject({
      status: "member",
      workspace: { id: workspaceId, handle, kind: "business" },
      membership: { role: "owner", clientId: null },
    })
  })

  it("returns a Member with their job title", async () => {
    const lookup = await loadMembership(member.client, member.userId, handle)
    expect(lookup).toMatchObject({
      status: "member",
      membership: { role: "member", jobTitle: "Designer", clientId: null },
    })
  })

  it("returns a client with their client ID", async () => {
    const lookup = await loadMembership(client.client, client.userId, handle)
    expect(lookup).toMatchObject({ status: "member", membership: { role: "client", clientId } })
  })

  it("matches the handle case-insensitively", async () => {
    const lookup = await loadMembership(owner.client, owner.userId, handle.toUpperCase())
    expect(lookup.status).toBe("member")
  })

  it("returns nothing for an outsider", async () => {
    expect(await loadMembership(outsider.client, outsider.userId, handle)).toEqual({ status: "none" })
  })

  it("returns nothing for an unknown or malformed handle", async () => {
    expect(await loadMembership(owner.client, owner.userId, `missing-${runId}`)).toEqual({ status: "none" })
    expect(await loadMembership(owner.client, owner.userId, "Not a handle!")).toEqual({ status: "none" })
    expect(await loadMembership(owner.client, owner.userId, "ab")).toEqual({ status: "none" })
  })

  it("sends a member from an old handle to the current one", async () => {
    expect(await loadMembership(member.client, member.userId, oldHandle)).toEqual({ status: "moved", handle })
    expect(await loadMembership(client.client, client.userId, oldHandle)).toEqual({ status: "moved", handle })
  })

  it("tells an outsider nothing about an old handle", async () => {
    expect(await loadMembership(outsider.client, outsider.userId, oldHandle)).toEqual({ status: "none" })
  })


  it("drops a removed member on the next call, still signed in (SI-AC-10)", async () => {
    expect((await loadMembership(member.client, member.userId, handle)).status).toBe("member")
    const removed = await adminClient()
      .from("workspace_members")
      .delete()
      .eq("workspace_id", workspaceId)
      .eq("user_id", member.userId)
    expect(removed.error).toBeNull()
    expect(await loadMembership(member.client, member.userId, handle)).toEqual({ status: "none" })
    expect(await loadMembership(member.client, member.userId, oldHandle)).toEqual({ status: "none" })
  })
})
