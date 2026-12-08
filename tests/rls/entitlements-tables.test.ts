import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { addTestAddon, addTestOverride, adminClient, cleanup } from "../fixtures/factories"
import { ACTOR_NAMES, actors, clientOf, expectRead, expectWriteDenied, type ActorName, type Actors } from "./helpers"

// The §5.3 matrix for U10's per-workspace tables: subscriptions, addons,
// entitlement_overrides. Owner and Admin read their workspace's rows; Members,
// clients, outsiders and anonymous visitors read none. Nobody writes through
// the API: rows come from the trial trigger, lapse_expired_trials,
// set_workspace_plan and the secret key. The catalogue (features, plans,
// plan_versions, plan_features) is in schema private, out of the API's reach.

const PERMISSION_DENIED = "42501"

let a: Actors
const ids = { subscriptions: "", addons: "", entitlement_overrides: "" }

beforeAll(async () => {
  a = await actors()
  const admin = adminClient()
  // The workspace's trial, opened by the trigger when it was created.
  const sub = await admin
    .from("subscriptions")
    .select("id")
    .eq("workspace_id", a.workspaceId)
    .is("ended_at", null)
    .single()
  if (sub.error) throw new Error(`No subscription for the workspace: ${sub.error.code}`)
  ids.subscriptions = sub.data.id
  ids.addons = await addTestAddon(a.workspaceId, "storage.gb", 50)
  ids.entitlement_overrides = await addTestOverride(a.workspaceId, "leads", { enabled: true, reason: "Beta grant" })
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

type Table = keyof typeof ids

const READS: Record<ActorName, number | "denied"> = {
  anon: "denied",
  outsider: 0,
  owner: 1,
  admin: 1,
  member: 0,
  client: 0,
}

const UPDATES: Record<Table, Record<string, unknown>> = {
  subscriptions: { status: "active" },
  addons: { quantity: 999 },
  entitlement_overrides: { limit_value: 999 },
}

const INSERTS: (workspaceId: string) => Record<Table, Record<string, unknown>> = (workspaceId) => ({
  subscriptions: { workspace_id: workspaceId, plan_version_id: "00000000-0000-0000-0000-000000000000", status: "active" },
  addons: { workspace_id: workspaceId, feature_key: "seats.included", quantity: 10, source: "grant" },
  entitlement_overrides: { workspace_id: workspaceId, feature_key: "audit_log", enabled: true, reason: "Self-granted" },
})

async function rowCount(table: Table) {
  const { data, error } = await adminClient().from(table).select("id").eq("workspace_id", a.workspaceId)
  if (error) throw new Error(`Could not count ${table}: ${error.code}`)
  return data.length
}

describe.each(Object.keys(ids) as Table[])("%s", (table) => {
  describe.each(ACTOR_NAMES)("%s", (name) => {
    it(`reads ${String(READS[name])}`, async () => {
      await expectRead(clientOf(a, name), table, { workspace_id: a.workspaceId, id: ids[table] }, READS[name])
    })

    it("can't insert", async () => {
      const before = await rowCount(table)
      const code = await expectWriteDenied(clientOf(a, name), table, { op: "insert", row: INSERTS(a.workspaceId)[table] })
      expect(code).toBe(PERMISSION_DENIED)
      expect(await rowCount(table)).toBe(before)
    })

    it("can't update", async () => {
      const code = await expectWriteDenied(clientOf(a, name), table, {
        op: "update",
        set: UPDATES[table],
        match: { id: ids[table] },
      })
      expect(code).toBe(PERMISSION_DENIED)
      const { data } = await adminClient()
        .from(table)
        .select("*")
        .eq("workspace_id", a.workspaceId)
        .eq("id", ids[table])
        .single()
      expect(data).not.toMatchObject(UPDATES[table])
    })

    it("can't delete", async () => {
      const code = await expectWriteDenied(clientOf(a, name), table, { op: "delete", match: { id: ids[table] } })
      expect(code).toBe(PERMISSION_DENIED)
      const { data } = await adminClient().from(table).select("id").eq("workspace_id", a.workspaceId).eq("id", ids[table])
      expect(data).toHaveLength(1)
    })
  })
})

describe("the plan catalogue is not reachable through the API", () => {
  it.each(["features", "plans", "plan_versions", "plan_features"])("%s can't be read, even with the secret key", async (table) => {
    for (const client of [a.owner.client, adminClient()]) {
      const { data, error } = await client.schema("private" as "public").from(table as "subscriptions").select("*")
      expect(data).toBeNull()
      expect(error).not.toBeNull()
    }
  })
})

describe("rows go with their workspace", () => {
  it("only the workspace's own rows are visible to its Owner", async () => {
    const { data, error } = await a.owner.client.from("subscriptions").select("workspace_id")
    expect(error).toBeNull()
    expect(new Set(data?.map((row) => row.workspace_id))).toEqual(new Set([a.workspaceId]))
  })
})
