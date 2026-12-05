import { beforeAll, describe, expect, it } from "vitest"

import {
  anonClient,
  ensureOwnedWorkspace,
  signInTestUser,
  type SignedInUser,
  type TestClient,
} from "./helpers"

// Cross-tenant checks for migration identity_and_workspaces, run against DEV.
// Postgres "insufficient privilege" is 42501: anon has no table grants, and
// nobody has insert grants on workspaces or workspace_members.
const PERMISSION_DENIED = "42501"

let a: SignedInUser
let b: SignedInUser
let anon: TestClient
let workspaceA: string
let workspaceB: string

beforeAll(async () => {
  ;[a, b] = await Promise.all([signInTestUser("A"), signInTestUser("B")])
  anon = anonClient()
  ;[workspaceA, workspaceB] = await Promise.all([
    ensureOwnedWorkspace(a, "RLS test workspace A"),
    ensureOwnedWorkspace(b, "RLS test workspace B"),
  ])
  expect(workspaceA).not.toBe(workspaceB)
}, 30_000)

describe("tenant isolation for user A", () => {
  it("cannot select workspace B", async () => {
    const byId = await a.client.from("workspaces").select("id").eq("id", workspaceB)
    expect(byId.error).toBeNull()
    expect(byId.data).toEqual([])

    const all = await a.client.from("workspaces").select("id")
    expect(all.error).toBeNull()
    const ids = all.data?.map((w) => w.id) ?? []
    expect(ids).toContain(workspaceA)
    expect(ids).not.toContain(workspaceB)
  })

  it("cannot select the members of workspace B", async () => {
    const { data, error } = await a.client
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", workspaceB)
    expect(error).toBeNull()
    expect(data).toEqual([])

    const all = await a.client.from("workspace_members").select("user_id, workspace_id")
    expect(all.error).toBeNull()
    expect(all.data?.some((m) => m.user_id === b.userId)).toBe(false)
  })

  it("cannot select user B's profile but can see their own", async () => {
    const theirs = await a.client.from("profiles").select("id").eq("id", b.userId)
    expect(theirs.error).toBeNull()
    expect(theirs.data).toEqual([])

    const own = await a.client.from("profiles").select("id").eq("id", a.userId)
    expect(own.error).toBeNull()
    expect(own.data).toHaveLength(1)
  })

  it("cannot update user B's profile", async () => {
    const before = await b.client.from("profiles").select("full_name").eq("id", b.userId).single()
    expect(before.error).toBeNull()

    const attempt = await a.client
      .from("profiles")
      .update({ full_name: "Changed by user A" })
      .eq("id", b.userId)
      .select("id")
    expect(attempt.error).toBeNull()
    expect(attempt.data).toEqual([])

    const after = await b.client.from("profiles").select("full_name").eq("id", b.userId).single()
    expect(after.data?.full_name).toBe(before.data?.full_name)
  })

  it("can update their own profile (positive control for the update policy)", async () => {
    const current = await a.client.from("profiles").select("full_name").eq("id", a.userId).single()
    expect(current.error).toBeNull()

    const res = await a.client
      .from("profiles")
      .update({ full_name: current.data?.full_name ?? null })
      .eq("id", a.userId)
      .select("id")
    expect(res.error).toBeNull()
    expect(res.data).toHaveLength(1)
  })
})

describe("anonymous access", () => {
  it.each(["workspaces", "workspace_members", "profiles"] as const)(
    "sees no rows in %s",
    async (table) => {
      const { data, error } = await anon.from(table).select("*").limit(1)
      // No grant for anon, so PostgREST refuses outright; either way, no rows.
      expect(data ?? []).toEqual([])
      expect(error?.code).toBe(PERMISSION_DENIED)
    }
  )

  it("cannot call create_workspace", async () => {
    const { data, error } = await anon.rpc("create_workspace", {
      p_name: "Anon workspace",
      p_kind: "freelancer",
    })
    expect(data).toBeNull()
    expect(error).not.toBeNull()
  })
})

describe("create_workspace", () => {
  it("made the caller the owner", async () => {
    const membership = await a.client
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", workspaceA)
      .eq("user_id", a.userId)
      .single()
    expect(membership.error).toBeNull()
    expect(membership.data?.role).toBe("owner")

    const workspace = await a.client
      .from("workspaces")
      .select("created_by")
      .eq("id", workspaceA)
      .single()
    expect(workspace.data?.created_by).toBe(a.userId)
  })

  it("rejects a name that is too short", async () => {
    const { data, error } = await a.client.rpc("create_workspace", {
      p_name: " x ",
      p_kind: "business",
    })
    expect(data).toBeNull()
    expect(error?.code).toBe("22023")
  })
})

describe("direct writes", () => {
  it("cannot insert into workspaces", async () => {
    const { error } = await a.client
      .from("workspaces")
      .insert({ name: "Direct insert", kind: "business", handle: "direct-insert-a", created_by: a.userId })
    expect(error?.code).toBe(PERMISSION_DENIED)
  })

  it("cannot insert into workspace_members (no joining workspace B)", async () => {
    const { error } = await a.client
      .from("workspace_members")
      .insert({ workspace_id: workspaceB, user_id: a.userId, role: "owner" })
    expect(error?.code).toBe(PERMISSION_DENIED)

    const check = await a.client.from("workspaces").select("id").eq("id", workspaceB)
    expect(check.data).toEqual([])
  })
})
