import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import {
  addMember,
  adminClient,
  anonymousClient,
  cleanup,
  createTestUser,
  createTestWorkspace,
  type TestUser,
} from "@/tests/fixtures/factories"

// resolvePostAuthPath against DEV with real sessions: PG-02 §4 landing rows 2–5,
// the role table (SI-AC-02), SG-01 / U08-AC-01, SI-BR-11 and deleted workspaces.

vi.mock("server-only", () => ({}))

const { resolvePostAuthPath } = await import("./post-auth-path")
const { setLastWorkspace } = await import("./set-last-workspace")

let newcomer: TestUser
let ownerA: TestUser
let ownerB: TestUser
let member: TestUser
let client: TestUser
let removed: TestUser
let workspaceA: string
let workspaceB: string
let handleA: string
let handleB: string

async function handleOf(workspaceId: string): Promise<string> {
  const { data, error } = await adminClient().from("workspaces").select("handle").eq("id", workspaceId).single()
  if (error) throw new Error(`Could not read handle: ${error.code}`)
  return data.handle
}

beforeAll(async () => {
  newcomer = await createTestUser("landing-new")
  ownerA = await createTestUser("landing-owner-a")
  ownerB = await createTestUser("landing-owner-b")
  member = await createTestUser("landing-member")
  client = await createTestUser("landing-client")
  removed = await createTestUser("landing-removed")
  workspaceA = await createTestWorkspace(ownerA)
  workspaceB = await createTestWorkspace(ownerB)
  handleA = await handleOf(workspaceA)
  handleB = await handleOf(workspaceB)
  await addMember(workspaceA, member, "member")
  await addMember(workspaceA, client, "client")
  await addMember(workspaceA, removed, "member")
}, 120_000)

afterAll(cleanup)

describe("resolvePostAuthPath", () => {
  it("sends a user with no membership to /onboarding and creates no workspace", async () => {
    expect(await resolvePostAuthPath(newcomer.client, `/w/${handleA}/dashboard`)).toBe("/onboarding?notice=no-access")
    expect(await resolvePostAuthPath(newcomer.client)).toBe("/onboarding")
    const memberships = await adminClient().from("workspace_members").select("workspace_id").eq("user_id", newcomer.userId)
    expect(memberships.error).toBeNull()
    expect(memberships.data).toEqual([])
  })

  it("lands each role on its page (SI-AC-02)", async () => {
    expect(await resolvePostAuthPath(ownerA.client)).toBe(`/w/${handleA}/dashboard`)
    expect(await resolvePostAuthPath(member.client)).toBe(`/w/${handleA}/dashboard`)
    expect(await resolvePostAuthPath(client.client)).toBe(`/w/${handleA}/portal`)
  })

  it("opens a deep link the person has access to (SI-AC-04)", async () => {
    const next = `/w/${handleA}/invoices/42?tab=items`
    expect(await resolvePostAuthPath(ownerA.client, next)).toBe(next)
    expect(await resolvePostAuthPath(client.client, `/w/${handleA}/portal/files`)).toBe(`/w/${handleA}/portal/files`)
  })

  it("refuses a deep link without access, with the notice (PG-02 §4 row 3)", async () => {
    expect(await resolvePostAuthPath(ownerA.client, `/w/${handleB}/invoices`)).toBe(
      `/w/${handleA}/dashboard?notice=no-access`,
    )
    expect(await resolvePostAuthPath(client.client, `/w/${handleA}/invoices`)).toBe(
      `/w/${handleA}/portal?notice=no-access`,
    )
  })

  it("ignores an off-site next without a notice (U08-AC-01)", async () => {
    expect(await resolvePostAuthPath(ownerA.client, "https://example.com")).toBe(`/w/${handleA}/dashboard`)
    expect(await resolvePostAuthPath(ownerA.client, "//example.com/w/x")).toBe(`/w/${handleA}/dashboard`)
  })

  it("adds the caller's notice, but no-access wins", async () => {
    expect(await resolvePostAuthPath(ownerA.client, null, { notice: "signed-in" })).toBe(
      `/w/${handleA}/dashboard?notice=signed-in`,
    )
    expect(await resolvePostAuthPath(ownerA.client, `/w/${handleB}`, { notice: "signed-in" })).toBe(
      `/w/${handleA}/dashboard?notice=no-access`,
    )
  })

  it("prefers the last-used workspace, then skips it once deleted", async () => {
    await addMember(workspaceB, member, "member")
    await setLastWorkspace(member.client, workspaceB)
    expect(await resolvePostAuthPath(member.client)).toBe(`/w/${handleB}/dashboard`)

    // PG-02 §8: a deleted workspace drops out and the landing re-runs.
    const deleted = await adminClient()
      .from("workspaces")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", workspaceB)
    expect(deleted.error).toBeNull()
    expect(await resolvePostAuthPath(member.client)).toBe(`/w/${handleA}/dashboard`)
  })

  it("sends someone removed from every workspace to /no-workspace (SI-BR-11)", async () => {
    await setLastWorkspace(removed.client, workspaceA)
    const gone = await adminClient()
      .from("workspace_members")
      .delete()
      .eq("workspace_id", workspaceA)
      .eq("user_id", removed.userId)
    expect(gone.error).toBeNull()
    expect(await resolvePostAuthPath(removed.client)).toBe("/no-workspace")
    expect(await resolvePostAuthPath(removed.client, `/w/${handleA}/dashboard`)).toBe("/no-workspace?notice=no-access")
  })

  it("sends an anonymous visitor to sign in", async () => {
    expect(await resolvePostAuthPath(anonymousClient())).toBe("/auth/login")
  })
})
