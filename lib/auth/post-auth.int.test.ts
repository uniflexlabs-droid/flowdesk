import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { adminClient, cleanup, createTestUser, createTestWorkspace, type TestUser } from "@/tests/fixtures/factories"

// resolvePostAuthPath against DEV with real sessions (PG-01 SU-BR-07): no
// membership means /onboarding, and sign-up metadata never creates a workspace.

vi.mock("server-only", () => ({}))

const { resolvePostAuthPath } = await import("@/lib/auth/post-auth")

let newcomer: TestUser
let owner: TestUser

beforeAll(async () => {
  newcomer = await createTestUser("post-auth-new")
  owner = await createTestUser("post-auth-owner")
  await createTestWorkspace(owner)

  // Metadata as the old sign-up form wrote it. It must not create anything now.
  const updated = await adminClient().auth.admin.updateUserById(newcomer.userId, {
    user_metadata: { kind: "business", workspace_name: "Old Metadata Studio" },
  })
  if (updated.error) throw new Error(`Could not set metadata: ${updated.error.code}`)
  const refreshed = await newcomer.client.auth.refreshSession()
  if (refreshed.error) throw new Error(`Could not refresh session: ${refreshed.error.code}`)
})

afterAll(cleanup)

describe("resolvePostAuthPath", () => {
  it("sends a user with no membership to /onboarding and creates no workspace", async () => {
    expect(await resolvePostAuthPath(newcomer.client, "/w/acme/dashboard")).toBe("/onboarding")
    const memberships = await adminClient().from("workspace_members").select("workspace_id").eq("user_id", newcomer.userId)
    expect(memberships.error).toBeNull()
    expect(memberships.data).toEqual([])
  })

  it("sends a member to a safe next, or /dashboard", async () => {
    expect(await resolvePostAuthPath(owner.client, "/settings")).toBe("/settings")
    expect(await resolvePostAuthPath(owner.client, "https://evil.example")).toBe("/dashboard")
    expect(await resolvePostAuthPath(owner.client)).toBe("/dashboard")
  })

  it("sends an anonymous visitor to sign in", async () => {
    const { anonymousClient } = await import("@/tests/fixtures/factories")
    expect(await resolvePostAuthPath(anonymousClient())).toBe("/auth/login")
  })
})
