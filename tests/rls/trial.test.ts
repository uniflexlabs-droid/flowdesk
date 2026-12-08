import { afterAll, describe, expect, it } from "vitest"

import { adminClient, cleanup, createTestUser, createTestWorkspace, setTestPlan } from "../fixtures/factories"

// EN-01 (trial on workspace insert) and EN-02's database half
// (lapse_expired_trials). The job that calls it and tells the Owner is tested
// in lib/jobs/lapse-trials.int.test.ts.

const DAY = 86_400_000

afterAll(async () => {
  await cleanup()
}, 60_000)

async function subscriptions(workspaceId: string) {
  const { data, error } = await adminClient()
    .from("subscriptions")
    .select("id, status, trial_ends_at, started_at, ended_at, plan_version_id")
    .eq("workspace_id", workspaceId)
    .order("created_at")
  if (error) throw new Error(`Could not read subscriptions: ${error.code}`)
  return data
}

async function planKey(owner: Awaited<ReturnType<typeof createTestUser>>, workspaceId: string) {
  const { data, error } = await owner.client.rpc("workspace_plan", { p_workspace_id: workspaceId })
  if (error) throw new Error(`workspace_plan failed: ${error.code}`)
  return data[0]?.plan_key
}

describe("trial on a new workspace (EN-01)", () => {
  it.each([
    ["freelancer", "solo"],
    ["business", "studio"],
  ] as const)("a %s workspace trials %s for 14 days", async (kind, plan) => {
    const owner = await createTestUser(`trial-${kind}`)
    const before = Date.now()
    const workspaceId = await createTestWorkspace(owner, kind)

    const [only, ...rest] = await subscriptions(workspaceId)
    expect(rest).toEqual([])
    expect(only).toMatchObject({ status: "trialing", ended_at: null })
    const endsAt = new Date(only?.trial_ends_at ?? 0).getTime()
    expect(endsAt).toBeGreaterThanOrEqual(before + 14 * DAY - 60_000)
    expect(endsAt).toBeLessThanOrEqual(Date.now() + 14 * DAY + 60_000)
    expect(await planKey(owner, workspaceId)).toBe(plan)
  })
})

describe("lapse_expired_trials (EN-02)", () => {
  it("moves a due trial to Free, leaves a running trial and a paid plan alone, audits, and runs once", async () => {
    const [dueOwner, runningOwner, paidOwner] = await Promise.all([
      createTestUser("lapse-due"),
      createTestUser("lapse-running"),
      createTestUser("lapse-paid"),
    ])
    const [due, running, paid] = await Promise.all([
      createTestWorkspace(dueOwner, "business"),
      createTestWorkspace(runningOwner, "freelancer"),
      createTestWorkspace(paidOwner, "business"),
    ])
    await setTestPlan(due, "studio", { status: "trialing", trialEndsAt: new Date(Date.now() - 1_000) })
    // A paid plan whose old trial date has passed is not a trial.
    await setTestPlan(paid, "studio", { status: "active", trialEndsAt: new Date(Date.now() - DAY) })
    const dueTrial = (await subscriptions(due)).find((row) => row.ended_at === null)

    const admin = adminClient()
    const first = await admin.rpc("lapse_expired_trials", {})
    expect(first.error).toBeNull()
    const mine = (first.data ?? []).filter((row) => [due, running, paid].includes(row.workspace_id))
    expect(mine).toEqual([{ workspace_id: due, owner_user_id: dueOwner.userId, moved_to_plan_key: "free", plan_name: "Free" }])

    const dueRows = await subscriptions(due)
    const open = dueRows.filter((row) => row.ended_at === null)
    expect(open).toHaveLength(1)
    expect(open[0]?.status).toBe("free")
    expect(dueRows.find((row) => row.id === dueTrial?.id)?.ended_at).not.toBeNull()
    expect(await planKey(dueOwner, due)).toBe("free")

    expect(await planKey(runningOwner, running)).toBe("solo")
    expect((await subscriptions(running)).filter((row) => row.ended_at === null)[0]?.status).toBe("trialing")
    expect(await planKey(paidOwner, paid)).toBe("studio")

    const audit = await admin
      .from("audit_log")
      .select("action, actor_id, entity_type, entity_id, summary")
      .eq("workspace_id", due)
      .eq("action", "subscription_lapsed")
    expect(audit.data).toEqual([
      {
        action: "subscription_lapsed",
        actor_id: null,
        entity_type: "subscription",
        entity_id: dueTrial?.id,
        summary: { from_status: "trialing", moved_to: "free" },
      },
    ])

    const second = await admin.rpc("lapse_expired_trials", {})
    expect(second.error).toBeNull()
    expect((second.data ?? []).filter((row) => row.workspace_id === due)).toEqual([])
    expect((await subscriptions(due)).filter((row) => row.ended_at === null)).toHaveLength(1)
  })

  it("lapsing lowers the limits to Free's", async () => {
    const owner = await createTestUser("lapse-limits")
    const workspaceId = await createTestWorkspace(owner, "business")
    await setTestPlan(workspaceId, "studio", { status: "trialing", trialEndsAt: new Date(Date.now() - 1_000) })
    const before = await owner.client.rpc("workspace_entitlements", { p_workspace_id: workspaceId })
    expect(before.data?.find((row) => row.key === "seats.included")?.limit_value).toBe(5)

    await adminClient().rpc("lapse_expired_trials", {})
    const after = await owner.client.rpc("workspace_entitlements", { p_workspace_id: workspaceId })
    expect(after.data?.find((row) => row.key === "seats.included")?.limit_value).toBe(1)
    expect(after.data?.find((row) => row.key === "leads")?.enabled).toBe(false)
  })

  it("can be called only with the secret key", async () => {
    const owner = await createTestUser("lapse-caller")
    await createTestWorkspace(owner, "business")
    const { data, error } = await owner.client.rpc("lapse_expired_trials", {})
    expect(data).toBeNull()
    expect(error?.code).toBe("42501")
  })
})
