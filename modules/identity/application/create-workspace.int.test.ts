import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"

import { adminClient, cleanup, createTestUser, runId } from "@/tests/fixtures/factories"

// createWorkspace against DEV, as real signed-in users (PG-01 SU-AC-05,
// SU-AC-06, SU-AC-11). Analytics is stubbed to count workspace_created.

vi.mock("server-only", () => ({}))
const track = vi.fn(async () => {})
vi.mock("@/lib/analytics", () => ({ track: (...args: unknown[]) => track(...(args as [])) }))

const { createWorkspace } = await import("./create-workspace")
const { workspaceSetupSchema } = await import("../schemas")

afterAll(cleanup)
beforeEach(() => track.mockClear())

const setup = (input: Record<string, unknown>) =>
  workspaceSetupSchema.parse({ fullName: "Asha Rao", kind: "business", workspaceName: `Studio ${runId}`, ...input })

describe("createWorkspace", () => {
  it("creates the workspace and its Owner, saves the setup fields and sends workspace_created once", async () => {
    const user = await createTestUser("uc-maker")
    const ctx = { supabase: user.client, userId: user.userId, requestId: "req-uc-1" }

    const first = await createWorkspace(ctx, setup({ fullName: " Asha  Rao ", teamSizeBand: "11-20" }))
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.data.created).toBe(true)

    const admin = adminClient()
    const workspace = await admin.from("workspaces").select("name, kind, team_size_band, time_zone").eq("id", first.data.workspaceId).single()
    expect(workspace.data).toEqual({ name: `Studio ${runId}`, kind: "business", team_size_band: "11-20", time_zone: "Asia/Kolkata" })
    const members = await admin.from("workspace_members").select("user_id, role").eq("workspace_id", first.data.workspaceId)
    expect(members.data).toEqual([{ user_id: user.userId, role: "owner" }])
    const profile = await admin.from("profiles").select("full_name").eq("id", user.userId).single()
    expect(profile.data?.full_name).toBe("Asha  Rao")

    expect(track).toHaveBeenCalledTimes(2)
    expect(track).toHaveBeenCalledWith("trial_started", {
      workspaceId: first.data.workspaceId,
      userId: user.userId,
      requestId: "req-uc-1",
      plan: "studio",
      trial_ends_at: expect.any(String),
    })
    expect(track).toHaveBeenCalledWith("workspace_created", {
      workspaceId: first.data.workspaceId,
      userId: user.userId,
      requestId: "req-uc-1",
      kind: "business",
      team_size_band: "11-20",
    })

    // A retry (double click, lost response) returns the same workspace, no new event.
    const again = await createWorkspace(ctx, setup({ kind: "freelancer", workspaceName: "Second try" }))
    expect(again).toEqual({ ok: true, data: { workspaceId: first.data.workspaceId, created: false } })
    expect(track).toHaveBeenCalledTimes(2)
    const owned = await admin.from("workspaces").select("id").eq("created_by", user.userId)
    expect(owned.data).toHaveLength(1)
  })

  it("saves a Freelancer without a team size", async () => {
    const user = await createTestUser("uc-solo")
    const result = await createWorkspace(
      { supabase: user.client, userId: user.userId, requestId: "req-uc-2" },
      setup({ kind: "freelancer", workspaceName: "Asha Rao" }),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const workspace = await adminClient().from("workspaces").select("kind, team_size_band").eq("id", result.data.workspaceId).single()
    expect(workspace.data).toEqual({ kind: "freelancer", team_size_band: null })
    expect(track).toHaveBeenCalledWith("workspace_created", expect.not.objectContaining({ team_size_band: expect.anything() }))
    expect(track).toHaveBeenCalledWith("trial_started", expect.objectContaining({ plan: "solo" }))
  })

  it("turns a name the database refuses into a field error, and saves nothing", async () => {
    const user = await createTestUser("uc-long")
    // Past the schema on purpose: the database is the last line of defence.
    const result = await createWorkspace(
      { supabase: user.client, userId: user.userId, requestId: "req-uc-3" },
      { fullName: "Asha Rao", kind: "business", workspaceName: "x".repeat(61), teamSizeBand: null },
    )
    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: "VALIDATION",
        requestId: "req-uc-3",
        fieldErrors: { workspaceName: ["Use 2 to 60 characters"] },
      }),
    })
    const owned = await adminClient().from("workspaces").select("id").eq("created_by", user.userId)
    expect(owned.data).toEqual([])
    expect(track).not.toHaveBeenCalled()
  })
})
