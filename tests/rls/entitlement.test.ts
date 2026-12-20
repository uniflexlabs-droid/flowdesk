import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  addTestAddon,
  addTestOverride,
  adminClient,
  cleanup,
  createTestInvitation,
  createTestAccount,
  setTestPlan,
} from "../fixtures/factories"
import { FEATURE_KEYS } from "@/modules/entitlements"

import { actors, clientOf, type Actors, type TestClient } from "./helpers"

// Effective entitlements (U10, PR-BR-01, PR-BR-02, EN-03, U10-AC-01, U10-AC-02):
// plan version + add-ons + overrides, computed only in private.effective_entitlements
// and read through workspace_entitlements. This is the plan's "unit" test for
// the rule, run against the database because the rule lives there once (rule 4).

const PERMISSION_DENIED = "42501"
const BAD_ARGUMENT = "22023"

type Entitlement = { key: string; kind: string; unit: string | null; enabled: boolean; limit_value: number | null; used: number | null }

let a: Actors

beforeAll(async () => {
  a = await actors()
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

async function entitlements(client: TestClient = a.owner.client, workspaceId = a.workspaceId) {
  const { data, error } = await client.rpc("workspace_entitlements", { p_workspace_id: workspaceId })
  if (error) throw new Error(`workspace_entitlements failed: ${error.code} ${error.message}`)
  return new Map((data as Entitlement[]).map((row) => [row.key, row]))
}

async function value(key: string) {
  const row = (await entitlements()).get(key)
  if (!row) throw new Error(`No entitlement ${key}`)
  return { enabled: row.enabled, limit: row.limit_value }
}

describe("values per plan (pricing §3–§4, seed data)", () => {
  it.each([
    ["free", { "leads": false, "clients.active_limit": 2, "seats.included": 1, "storage.gb": 1, "approvals": false, "audit_log": false }],
    ["solo", { "leads": true, "clients.active_limit": null, "seats.included": 1, "storage.gb": 10, "approvals": false, "audit_log": false }],
    ["studio", { "leads": true, "clients.active_limit": null, "seats.included": 5, "storage.gb": 50, "approvals": true, "audit_log": false }],
    ["agency", { "leads": true, "clients.active_limit": null, "seats.included": 15, "storage.gb": 150, "approvals": true, "audit_log": true }],
  ] as const)("%s", async (plan, expected) => {
    await setTestPlan(a.workspaceId, plan)
    const all = await entitlements()
    for (const [key, want] of Object.entries(expected)) {
      const row = all.get(key)
      if (typeof want === "boolean") expect(row?.enabled, key).toBe(want)
      else {
        expect(row?.enabled, key).toBe(true)
        expect(row?.limit_value, key).toBe(want)
      }
    }
  })

  it("custom fields are on the top plan only (A-10), unlimited there", async () => {
    for (const plan of ["free", "solo", "studio"] as const) {
      await setTestPlan(a.workspaceId, plan)
      expect(await value("custom_fields.limit")).toEqual({ enabled: false, limit: 0 })
    }
    await setTestPlan(a.workspaceId, "agency")
    expect(await value("custom_fields.limit")).toEqual({ enabled: true, limit: null })
  })

  it("reserved and post-MVP keys exist and are off, even on the top plan (§2.19 item 4)", async () => {
    await setTestPlan(a.workspaceId, "agency")
    const all = await entitlements()
    for (const key of ["marketplace", "marketplace.fee_rate", "ai.credits", "notify.whatsapp", "integrations.razorpay", "deals"]) {
      expect(all.get(key)?.enabled, key).toBe(false)
    }
  })

  it("answers by feature key only: no plan name or price in the result (PR-BR-03)", async () => {
    const { data } = await a.owner.client.rpc("workspace_entitlements", { p_workspace_id: a.workspaceId })
    expect(Object.keys(data?.[0] ?? {}).sort()).toEqual(["enabled", "key", "kind", "limit_value", "unit", "used"])
  })
})

describe("add-ons and overrides (PR-BR-02)", () => {
  beforeAll(async () => {
    await setTestPlan(a.workspaceId, "studio")
  })

  it("an active add-on adds to a finite limit; expired and future ones don't", async () => {
    const hour = 3_600_000
    await addTestAddon(a.workspaceId, "storage.gb", 50)
    await addTestAddon(a.workspaceId, "storage.gb", 50, { startsAt: new Date(Date.now() - 2 * hour), expiresAt: new Date(Date.now() - hour) })
    await addTestAddon(a.workspaceId, "storage.gb", 50, { startsAt: new Date(Date.now() + hour) })
    expect(await value("storage.gb")).toEqual({ enabled: true, limit: 100 })
  })

  it("an add-on leaves an unlimited limit unlimited", async () => {
    await addTestAddon(a.workspaceId, "clients.active_limit", 5)
    expect(await value("clients.active_limit")).toEqual({ enabled: true, limit: null })
  })

  it("U10-AC-02: an override applies until it expires", async () => {
    const id = await addTestOverride(a.workspaceId, "approvals", {
      enabled: false,
      expiresAt: new Date(Date.now() + 3_600_000),
      reason: "Paused by support",
    })
    expect((await value("approvals")).enabled).toBe(false)

    const expired = await adminClient()
      .from("entitlement_overrides")
      .update({ expires_at: new Date(Date.now() - 1_000).toISOString() })
      .eq("workspace_id", a.workspaceId)
      .eq("id", id)
    expect(expired.error).toBeNull()
    expect((await value("approvals")).enabled).toBe(true)
  })

  it("an override's limit replaces plan and add-ons together; one that sets only `enabled` keeps the limit", async () => {
    await addTestAddon(a.workspaceId, "seats.included", 2)
    expect(await value("seats.included")).toEqual({ enabled: true, limit: 7 })
    await addTestOverride(a.workspaceId, "seats.included", { limitValue: 3 })
    expect(await value("seats.included")).toEqual({ enabled: true, limit: 3 })
    await addTestOverride(a.workspaceId, "seats.included", { enabled: true })
    expect(await value("seats.included")).toEqual({ enabled: true, limit: 7 })
  })

  it("an override can switch on a feature the plan lacks", async () => {
    expect((await value("audit_log")).enabled).toBe(false)
    await addTestOverride(a.workspaceId, "audit_log", { enabled: true, reason: "Pilot" })
    expect((await value("audit_log")).enabled).toBe(true)
  })

  it("refuses an add-on on a flag, an override with a limit on a flag, and an unknown key", async () => {
    const admin = adminClient()
    const flagAddon = await admin
      .from("addons")
      .insert({ workspace_id: a.workspaceId, feature_key: "leads", quantity: 1, source: "grant" })
    expect(flagAddon.error?.code).toBe(BAD_ARGUMENT)
    const flagLimit = await admin
      .from("entitlement_overrides")
      .insert({ workspace_id: a.workspaceId, feature_key: "portal", limit_value: 3, reason: "Wrong kind" })
    expect(flagLimit.error?.code).toBe(BAD_ARGUMENT)
    const unknown = await admin
      .from("addons")
      .insert({ workspace_id: a.workspaceId, feature_key: "nope.unknown", quantity: 1, source: "grant" })
    expect(unknown.error?.code).toBe("23503")
  })
})

describe("U10-AC-01: changing a plan's feature value changes behaviour, with no code change", () => {
  it("switching `deals` on for Studio turns it on for a Studio workspace, and off again", async () => {
    await setTestPlan(a.workspaceId, "studio")
    const admin = adminClient()
    expect((await value("deals")).enabled).toBe(false)
    try {
      const on = await admin.rpc("set_plan_feature", { p_plan_key: "studio", p_feature_key: "deals", p_enabled: true })
      expect(on.error).toBeNull()
      expect((await value("deals")).enabled).toBe(true)
    } finally {
      // Seed data is shared by every DEV workspace: always put it back.
      const off = await admin.rpc("set_plan_feature", { p_plan_key: "studio", p_feature_key: "deals", p_enabled: false })
      expect(off.error).toBeNull()
    }
    expect((await value("deals")).enabled).toBe(false)
  })

  it("set_plan_feature and set_workspace_plan refuse unknown keys and every signed-in user", async () => {
    const admin = adminClient()
    const badFeature = await admin.rpc("set_plan_feature", { p_plan_key: "studio", p_feature_key: "nope", p_enabled: true })
    expect(badFeature.error?.code).toBe(BAD_ARGUMENT)
    const badPlan = await admin.rpc("set_workspace_plan", { p_workspace_id: a.workspaceId, p_plan_key: "platinum" })
    expect(badPlan.error?.code).toBe(BAD_ARGUMENT)

    for (const name of ["anon", "owner"] as const) {
      const feature = await clientOf(a, name).rpc("set_plan_feature", { p_plan_key: "free", p_feature_key: "deals", p_enabled: true })
      expect(feature.error?.code).toBe(PERMISSION_DENIED)
      const plan = await clientOf(a, name).rpc("set_workspace_plan", { p_workspace_id: a.workspaceId, p_plan_key: "agency" })
      expect(plan.error?.code).toBe(PERMISSION_DENIED)
    }
  })
})

describe("workspace_entitlements access", () => {
  it.each(["owner", "admin", "member"] as const)("answers the %s", async (name) => {
    const all = await entitlements(clientOf(a, name))
    expect(all.get("portal")?.enabled).toBe(true)
  })

  it.each(["anon", "outsider", "client"] as const)("refuses the %s", async (name) => {
    const { data, error } = await clientOf(a, name).rpc("workspace_entitlements", { p_workspace_id: a.workspaceId })
    expect(data).toBeNull()
    expect(error?.code).toBe(PERMISSION_DENIED)
  })
})

describe("usage is counted live (EN-03)", () => {
  it("seats = staff memberships + pending, unexpired member invites; not clients, expired, cancelled or client invites", async () => {
    // Staff: owner, admin, member. The client actor doesn't count.
    expect((await entitlements()).get("seats.included")?.used).toBe(3)

    const pending = await createTestAccount("pending")
    await createTestInvitation(a.workspaceId, { kind: "member", email: pending.email, role: "member" })
    await createTestInvitation(a.workspaceId, {
      kind: "member",
      email: `expired-${pending.email}`,
      role: "member",
      expiresAt: new Date(Date.now() - 1_000),
    })
    await createTestInvitation(a.workspaceId, { kind: "member", email: `cancelled-${pending.email}`, role: "member", status: "cancelled" })
    await createTestInvitation(a.workspaceId, { kind: "client", email: `client-${pending.email}`, role: "client" })

    expect((await entitlements()).get("seats.included")?.used).toBe(4)
  })

  it("limits without a counter yet report 0 (clients U13, storage U34, custom fields U42); flags report nothing", async () => {
    const all = await entitlements()
    expect(all.get("clients.active_limit")?.used).toBe(0)
    expect(all.get("storage.gb")?.used).toBe(0)
    expect(all.get("custom_fields.limit")?.used).toBe(0)
    expect(all.get("ai.credits")?.used).toBeNull()
    expect(all.get("portal")?.used).toBeNull()
  })
})

describe("workspace_plan", () => {
  it("shows the Owner and Admin the current plan, and no one else", async () => {
    await setTestPlan(a.workspaceId, "studio")
    for (const name of ["owner", "admin"] as const) {
      const { data, error } = await clientOf(a, name).rpc("workspace_plan", { p_workspace_id: a.workspaceId })
      expect(error).toBeNull()
      expect(data).toEqual([
        expect.objectContaining({ plan_key: "studio", plan_name: "Studio", status: "active", founding_member: false }),
      ])
    }
    for (const name of ["anon", "outsider", "member", "client"] as const) {
      const { data, error } = await clientOf(a, name).rpc("workspace_plan", { p_workspace_id: a.workspaceId })
      expect(data).toBeNull()
      expect(error?.code).toBe(PERMISSION_DENIED)
    }
  })
})

describe("FEATURE_KEYS matches the catalogue (U10b)", () => {
  it("lists every catalogue key and nothing else, so a typed key always exists", async () => {
    const fromDb = [...(await entitlements()).keys()].sort()
    expect([...FEATURE_KEYS].sort()).toEqual(fromDb)
  })
})
