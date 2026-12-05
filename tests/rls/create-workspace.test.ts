import { afterAll, describe, expect, it } from "vitest"

import { adminClient, anonymousClient, cleanup, createTestUser, createTestWorkspace, runId, type TestUser } from "../fixtures/factories"

// create_workspace (U06, ID-01, ID-02, SU-BR-04, SU-BR-05, SU-BR-08). Each case
// uses a fresh user, because an account owns at most one workspace.

// Refused calls create nothing, so they share one user (DEV limits sign-ins per IP).
let refusedCaller: TestUser | undefined
async function refused() {
  refusedCaller ??= await createTestUser("refused")
  return refusedCaller
}

afterAll(async () => {
  await cleanup()
}, 60_000)

async function workspace(id: string) {
  const { data, error } = await adminClient().from("workspaces").select("*").eq("id", id).single()
  if (error) throw new Error(`Could not read workspace: ${error.code}`)
  return data
}

async function memberships(workspaceId: string) {
  const { data, error } = await adminClient()
    .from("workspace_members")
    .select("user_id, role")
    .eq("workspace_id", workspaceId)
  if (error) throw new Error(`Could not read memberships: ${error.code}`)
  return data
}

async function ownedBy(userId: string) {
  const { data, error } = await adminClient().from("workspaces").select("id").eq("created_by", userId)
  if (error) throw new Error(`Could not read workspaces: ${error.code}`)
  return data.map((w) => w.id)
}

describe("create_workspace", () => {
  it("makes the workspace, a handle and one Owner membership, and saves the setup fields (SU-AC-05)", async () => {
    const user = await createTestUser("maker")
    const { data: id, error } = await user.client.rpc("create_workspace", {
      p_name: `  Studio ${runId} & Co  `,
      p_kind: "business",
      p_team_size_band: "6-10",
      p_full_name: "  Asha Rao ",
    })
    expect(error).toBeNull()

    const row = await workspace(id as string)
    expect(row).toMatchObject({
      name: `Studio ${runId} & Co`,
      kind: "business",
      handle: `studio-${runId}-co`,
      team_size_band: "6-10",
      time_zone: "Asia/Kolkata",
      currency: "INR",
      created_by: user.userId,
      deleted_at: null,
    })
    expect(await memberships(id as string)).toEqual([{ user_id: user.userId, role: "owner" }])

    const profile = await adminClient().from("profiles").select("full_name").eq("id", user.userId).single()
    expect(profile.data?.full_name).toBe("Asha Rao")
  })

  it("returns the same workspace when called again (SU-AC-06)", async () => {
    const user = await createTestUser("again")
    const first = await user.client.rpc("create_workspace", { p_name: "First try", p_kind: "freelancer" })
    const second = await user.client.rpc("create_workspace", { p_name: "Second try", p_kind: "business" })
    expect(first.error).toBeNull()
    expect(second.error).toBeNull()
    expect(second.data).toBe(first.data)
    expect(await ownedBy(user.userId)).toEqual([first.data])
    expect((await workspace(first.data as string)).name).toBe("First try")
  })

  it("creates one workspace from parallel calls (double submit)", async () => {
    const user = await createTestUser("double")
    const calls = await Promise.all(
      [1, 2, 3].map(() => user.client.rpc("create_workspace", { p_name: `Double ${runId}`, p_kind: "business" })),
    )
    for (const call of calls) expect(call.error).toBeNull()
    const ids = new Set(calls.map((call) => call.data))
    expect(ids.size).toBe(1)
    expect(await ownedBy(user.userId)).toHaveLength(1)
  })

  it.each([
    ["a name that is too short", { p_name: " x ", p_kind: "business" }],
    ["a name over 60 characters (U07b)", { p_name: "n".repeat(61), p_kind: "business" }],
    ["a team size on a Freelancer workspace", { p_name: "Solo", p_kind: "freelancer", p_team_size_band: "2-5" }],
    ["a team size outside the list", { p_name: "Team", p_kind: "business", p_team_size_band: "3-7" }],
    ["a blank name for the person", { p_name: "Team", p_kind: "business", p_full_name: "   " }],
    ["a name for the person over 80 characters", { p_name: "Team", p_kind: "business", p_full_name: "p".repeat(81) }],
  ] as const)("refuses %s", async (_case, args) => {
    const user = await refused()
    const { data, error } = await user.client.rpc("create_workspace", args)
    expect(data).toBeNull()
    expect(error?.code).toBe("22023")
    expect(await ownedBy(user.userId)).toEqual([])
  })

  it("accepts a name of exactly 60 characters, after trimming (U07b)", async () => {
    const user = await createTestUser("sixty")
    const name = `${runId}${"n".repeat(60 - runId.length)}`
    const { data, error } = await user.client.rpc("create_workspace", { p_name: `  ${name}  `, p_kind: "business" })
    expect(error).toBeNull()
    expect((await workspace(data as string)).name).toBe(name)
  })

  it("holds every new or renamed workspace to 60 characters in the table too (U07b)", async () => {
    const user = await createTestUser("rename")
    const id = await createTestWorkspace(user)
    const { error } = await adminClient().from("workspaces").update({ name: "n".repeat(61) }).eq("id", id)
    expect(error?.code).toBe("23514")
    expect((await workspace(id)).name).not.toHaveLength(61)
  })

  it("refuses anonymous callers", async () => {
    const { data, error } = await anonymousClient().rpc("create_workspace", { p_name: "Anon", p_kind: "business" })
    expect(data).toBeNull()
    expect(error?.code).toBe("42501")
  })

  it("has no way to pass a role", async () => {
    const user = await refused()
    const { data, error } = await user.client.rpc("create_workspace", {
      p_name: "Tamper",
      p_kind: "business",
      // Not a parameter: PostgREST finds no matching function.
      p_role: "client",
    } as never)
    expect(data).toBeNull()
    expect(error).not.toBeNull()
    expect(await ownedBy(user.userId)).toEqual([])
  })
})

describe("handles (ID-02, U06-AC-02)", () => {
  async function handleFor(label: string, name: string) {
    const user = await createTestUser(label)
    const { data, error } = await user.client.rpc("create_workspace", { p_name: name, p_kind: "business" })
    if (error) throw new Error(`create_workspace failed: ${error.code} ${error.message}`)
    return (await workspace(data)).handle
  }

  it("never assigns a reserved handle", async () => {
    const handle = await handleFor("reserved", "Admin")
    expect(handle).not.toBe("admin")
    expect(handle).toMatch(/^admin-\d+$/)
  })

  it("suffixes a handle that is taken", async () => {
    const first = await handleFor("twin-one", `Twin ${runId}`)
    const second = await handleFor("twin-two", `TWIN ${runId}`)
    expect(first).toBe(`twin-${runId}`)
    expect(second).toBe(`twin-${runId}-2`)
  })

  it("suffixes a handle another workspace used before", async () => {
    const owner = await createTestUser("history-owner")
    const ownerWorkspace = await createTestWorkspace(owner)
    const seeded = await adminClient()
      .from("workspace_handle_history")
      .insert({ workspace_id: ownerWorkspace, handle: `ghost-${runId}` })
    expect(seeded.error).toBeNull()

    expect(await handleFor("ghost", `Ghost ${runId}`)).toBe(`ghost-${runId}-2`)
  })

  it("falls back to 'workspace' when the name gives too little", async () => {
    expect(await handleFor("symbols", "!!")).toMatch(/^workspace-\d+$/)
  })

  it("keeps long names to 40 characters", async () => {
    const handle = await handleFor("long-name", `${"Long ".repeat(9)}${runId}`)
    expect(handle.length).toBeLessThanOrEqual(40)
    expect(handle).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })
})
