import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { INDIA_STATES } from "@/modules/settings"
import type { Database } from "@/lib/database.types"
import { gstinCheckChar } from "@/lib/validators"

import {
  addTestOverride,
  adminClient,
  cleanup,
  createTestUser,
  createTestWorkspace,
  runId,
  setTestPlan,
  type TestClient,
} from "../fixtures/factories"
import { ACTOR_NAMES, actors, clientOf, expectRead, expectWriteDenied, type Actors } from "./helpers"

// U12a (docs/specs/U12a-workspace-business-data.md): india_states,
// workspace_settings, update_workspace, change_workspace_handle,
// convert_to_business and the `branding` bucket. ST-01, ST-02, ST-04, ST-05,
// U12-AC-01, U12-AC-02 (database half), U12-AC-03 (database half).

const DENIED = "42501"
const DUPLICATE = "23505"
const BAD_INPUT = "22023"
const CHECK = "23514"
const NOT_IN_PLAN = "53400"

const GSTIN_27 = "27AAPFU0939F1ZV"
const gstinFor = (state: string, pan = "AAPFU0939F") => {
  const first14 = `${state}${pan}1Z`
  return first14 + gstinCheckChar(first14)
}

let a: Actors

beforeAll(async () => {
  a = await actors()
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

async function settingsRow(workspaceId: string) {
  const { data, error } = await adminClient().from("workspace_settings").select("*").eq("workspace_id", workspaceId).single()
  if (error) throw new Error(`Could not read settings: ${error.code}`)
  return data
}

async function workspaceRow(workspaceId: string) {
  const { data, error } = await adminClient().from("workspaces").select("name, handle, kind, time_zone").eq("id", workspaceId).single()
  if (error) throw new Error(`Could not read the workspace: ${error.code}`)
  return data
}

type SettingsUpdate = Database["public"]["Tables"]["workspace_settings"]["Update"]

const update = (client: TestClient, set: SettingsUpdate, workspaceId = a.workspaceId) =>
  client.from("workspace_settings").update(set).eq("workspace_id", workspaceId).select("workspace_id")

describe("india_states", () => {
  it("matches the app's list exactly", async () => {
    const { data, error } = await a.member.client.from("india_states").select("*").order("code")
    expect(error).toBeNull()
    expect(
      data?.map((s) => ({ code: s.code, name: s.name, isUnionTerritory: s.is_union_territory, selectable: s.selectable })),
    ).toEqual([...INDIA_STATES].sort((x, y) => x.code.localeCompare(y.code)))
  })

  it("is read-only, and anon can't read it", async () => {
    await expectRead(a.anon, "india_states", { code: "27" }, "denied")
    await expectWriteDenied(a.owner.client, "india_states", { op: "insert", row: { code: "99", name: "Nowhere" } })
    await expectWriteDenied(a.owner.client, "india_states", { op: "update", set: { name: "X" }, match: { code: "27" } })
    await expectWriteDenied(a.owner.client, "india_states", { op: "delete", match: { code: "27" } })
  })
})

describe("workspace_settings rows and policies", () => {
  it("is made with the workspace, with the defaults", async () => {
    const row = await settingsRow(a.workspaceId)
    expect(row).toMatchObject({
      gst_registered: false,
      gstin: null,
      default_gst_rate_bp: 1800,
      working_days: [1, 2, 3, 4, 5, 6],
      work_starts_at: "10:00:00",
      work_ends_at: "19:00:00",
      brand_color: null,
      logo_path: null,
    })
  })

  it("lets staff read it; clients, outsiders and anon can't (ST-01)", async () => {
    const expected = { anon: "denied", outsider: 0, owner: 1, admin: 1, member: 1, client: 0 } as const
    for (const name of ACTOR_NAMES) {
      await expectRead(clientOf(a, name), "workspace_settings", { workspace_id: a.workspaceId }, expected[name])
    }
  })

  it("lets Owner and Admin update it; a Member, a client and an outsider change nothing (U12-AC-03)", async () => {
    for (const client of [a.owner.client, a.admin.client]) {
      const { data, error } = await update(client, { legal_name: "Pixel Works LLP" })
      expect(error).toBeNull()
      expect(data).toHaveLength(1)
    }
    for (const name of ["member", "client", "outsider", "anon"] as const) {
      await expectWriteDenied(clientOf(a, name), "workspace_settings", {
        op: "update",
        set: { legal_name: `Hijack ${name}` },
        match: { workspace_id: a.workspaceId },
      })
    }
    expect((await settingsRow(a.workspaceId)).legal_name).toBe("Pixel Works LLP")
  })

  it("can't be inserted, deleted or moved to another workspace", async () => {
    await expectWriteDenied(a.owner.client, "workspace_settings", { op: "insert", row: { workspace_id: a.otherWorkspaceId } })
    await expectWriteDenied(a.owner.client, "workspace_settings", { op: "delete", match: { workspace_id: a.workspaceId } })
    await expectWriteDenied(a.owner.client, "workspace_settings", {
      op: "update",
      set: { workspace_id: a.otherWorkspaceId },
      match: { workspace_id: a.workspaceId },
    })
    expect(await settingsRow(a.workspaceId)).toBeTruthy()
  })
})

describe("GST checks (ST-02, U12-AC-01)", () => {
  it("accepts a valid GSTIN for the chosen state with its PAN", async () => {
    const { error } = await update(a.owner.client, { state_code: "27", gst_registered: true, gstin: GSTIN_27, pan: "AAPFU0939F" })
    expect(error).toBeNull()
    expect(await settingsRow(a.workspaceId)).toMatchObject({ gstin: GSTIN_27, state_code: "27" })
  })

  it("refuses a wrong check character, another state's GSTIN, and a different PAN", async () => {
    const wrongCheck = await update(a.owner.client, { state_code: "27", gst_registered: true, gstin: "27AAPFU0939F1ZA" })
    expect(wrongCheck.error?.code).toBe(CHECK)
    const otherState = await update(a.owner.client, { state_code: "27", gst_registered: true, gstin: gstinFor("29") })
    expect(otherState.error?.code).toBe(CHECK)
    const otherPan = await update(a.owner.client, { pan: "AAPFU0939G" })
    expect(otherPan.error?.code).toBe(CHECK)
    expect((await settingsRow(a.workspaceId)).gstin).toBe(GSTIN_27)
  })

  it("keeps registration and GSTIN together, and needs a state", async () => {
    expect((await update(a.owner.client, { gst_registered: false })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { state_code: null })).error?.code).toBe(CHECK)
    const off = await update(a.owner.client, { gst_registered: false, gstin: null })
    expect(off.error).toBeNull()
  })

  it("refuses an unknown state, bad PIN, SAC and GST rate", async () => {
    expect((await update(a.owner.client, { state_code: "99" })).error?.code).toBe("23503")
    expect((await update(a.owner.client, { pin_code: "012345" })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { default_sac_code: "123456" })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { default_gst_rate_bp: 1200 })).error?.code).toBe(CHECK)
  })

  it("refuses empty or reversed working hours", async () => {
    expect((await update(a.owner.client, { working_days: [] })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { working_days: [0, 1] })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { work_starts_at: "19:00", work_ends_at: "10:00" })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { working_days: [1, 2, 3, 4, 5], work_starts_at: "09:30" })).error).toBeNull()
  })
})

describe("branding", () => {
  it("refuses a brand colour without branding.portal and allows it with it", async () => {
    await addTestOverride(a.workspaceId, "branding.portal", { enabled: false })
    const refused = await update(a.owner.client, { brand_color: "violet" })
    expect(refused.error?.code).toBe(NOT_IN_PLAN)

    await addTestOverride(a.workspaceId, "branding.portal", { enabled: true })
    expect((await update(a.owner.client, { brand_color: "violet" })).error).toBeNull()
    expect((await update(a.owner.client, { brand_color: "#7A2FA6" })).error?.code).toBe(CHECK)
    // Clearing it is always allowed.
    await addTestOverride(a.workspaceId, "branding.portal", { enabled: false })
    expect((await update(a.owner.client, { brand_color: null })).error).toBeNull()
  })

  it("takes only a logo path in its own workspace's branding folder", async () => {
    expect((await update(a.owner.client, { logo_path: `${a.otherWorkspaceId}/branding/logo.png` })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { logo_path: `${a.workspaceId}/files/logo.png` })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { logo_path: `${a.workspaceId}/branding/logo.svg` })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { logo_path: `${a.workspaceId}/branding/logo.png` })).error).toBeNull()
    expect((await update(a.owner.client, { logo_path: null })).error).toBeNull()
  })

  it("lets Owner and Admin upload to their own branding folder only", async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const upload = (client: TestClient, path: string, contentType = "image/png") =>
      client.storage.from("branding").upload(path, png, { contentType })
    const own = `${a.workspaceId}/branding/rls-${runId}.png`

    expect((await upload(a.owner.client, own)).error).toBeNull()
    const adminPath = `${a.workspaceId}/branding/rls-${runId}-admin.png`
    expect((await upload(a.admin.client, adminPath)).error).toBeNull()

    for (const name of ["member", "client", "outsider"] as const) {
      expect((await upload(a[name].client, `${a.workspaceId}/branding/rls-${runId}-${name}.png`)).error).not.toBeNull()
    }
    expect((await upload(a.anon, `${a.workspaceId}/branding/rls-${runId}-anon.png`)).error).not.toBeNull()
    expect((await upload(a.owner.client, `${a.otherWorkspaceId}/branding/rls-${runId}.png`)).error).not.toBeNull()
    expect((await upload(a.owner.client, `${a.workspaceId}/files/rls-${runId}.png`)).error).not.toBeNull()
    expect((await upload(a.owner.client, `${a.workspaceId}/branding/rls-${runId}.svg`, "image/svg+xml")).error).not.toBeNull()

    // A Member can't delete it either; the Owner can.
    const memberDelete = await a.member.client.storage.from("branding").remove([own])
    expect(memberDelete.data ?? []).toEqual([])
    const removed = await a.owner.client.storage.from("branding").remove([own, adminPath])
    expect(removed.error).toBeNull()
    expect(removed.data).toHaveLength(2)
  })
})

describe("update_workspace", () => {
  it("lets Owner and Admin rename and set the time zone", async () => {
    const { error } = await a.admin.client.rpc("update_workspace", {
      p_workspace_id: a.workspaceId,
      p_name: `  RLS ${runId} renamed  `,
      p_time_zone: "Asia/Dubai",
    })
    expect(error).toBeNull()
    expect(await workspaceRow(a.workspaceId)).toMatchObject({ name: `RLS ${runId} renamed`, time_zone: "Asia/Dubai" })
  })

  it("refuses a Member, a client and an outsider, and bad input", async () => {
    for (const client of [a.member.client, a.client.client, a.outsider.client]) {
      const { error } = await client.rpc("update_workspace", { p_workspace_id: a.workspaceId, p_name: "Hijack", p_time_zone: "Asia/Kolkata" })
      expect(error?.code).toBe(DENIED)
    }
    const badZone = await a.owner.client.rpc("update_workspace", { p_workspace_id: a.workspaceId, p_name: "Good name", p_time_zone: "Mars/Base" })
    expect(badZone.error?.code).toBe(BAD_INPUT)
    const badName = await a.owner.client.rpc("update_workspace", { p_workspace_id: a.workspaceId, p_name: "x", p_time_zone: "Asia/Kolkata" })
    expect(badName.error?.code).toBe(BAD_INPUT)
    expect((await workspaceRow(a.workspaceId)).name).toBe(`RLS ${runId} renamed`)
  })

  it("has no direct update on workspaces", async () => {
    await expectWriteDenied(a.owner.client, "workspaces", { op: "update", set: { name: "Direct" }, match: { id: a.workspaceId } })
  })
})

describe("change_workspace_handle (ST-04)", () => {
  const handle = (label: string) => `u12-${runId}-${label}`.toLowerCase()
  const change = (client: TestClient, newHandle: string, workspaceId = a.workspaceId) =>
    client.rpc("change_workspace_handle", { p_workspace_id: workspaceId, p_handle: newHandle })

  async function history(workspaceId: string) {
    const { data, error } = await adminClient().from("workspace_handle_history").select("handle").eq("workspace_id", workspaceId)
    if (error) throw new Error(`Could not read handle history: ${error.code}`)
    return data.map((row) => row.handle)
  }

  it("moves the workspace and keeps the old handle, which no one else can take", async () => {
    const before = (await workspaceRow(a.workspaceId)).handle
    const first = handle("one")
    const { data, error } = await change(a.owner.client, ` ${first.toUpperCase()} `)
    expect(error).toBeNull()
    expect(data).toBe(first)
    expect((await workspaceRow(a.workspaceId)).handle).toBe(first)
    expect(await history(a.workspaceId)).toContain(before)

    const takeOld = await change(a.outsider.client, before, a.otherWorkspaceId)
    expect(takeOld.error?.code).toBe(DUPLICATE)
    const takeCurrent = await change(a.outsider.client, first, a.otherWorkspaceId)
    expect(takeCurrent.error?.code).toBe(DUPLICATE)
  })

  it("is the same handle again without a new history row", async () => {
    const current = (await workspaceRow(a.workspaceId)).handle
    const rows = (await history(a.workspaceId)).length
    expect((await change(a.admin.client, current)).data).toBe(current)
    expect(await history(a.workspaceId)).toHaveLength(rows)
  })

  it("can move back to one of its own old handles", async () => {
    const first = (await workspaceRow(a.workspaceId)).handle
    const second = handle("two")
    expect((await change(a.owner.client, second)).error).toBeNull()
    expect((await change(a.owner.client, first)).error).toBeNull()
    const past = await history(a.workspaceId)
    expect(past).not.toContain(first)
    expect(past).toContain(second)
  })

  it("refuses reserved and malformed handles, and anyone but Owner and Admin", async () => {
    expect((await change(a.owner.client, "settings")).error?.code).toBe(BAD_INPUT)
    for (const bad of ["ab", "bad--handle", "bad_handle", "x".repeat(41)]) {
      expect((await change(a.owner.client, bad)).error?.code).toBe(BAD_INPUT)
    }
    for (const client of [a.member.client, a.client.client, a.outsider.client]) {
      expect((await change(client, handle("hijack"))).error?.code).toBe(DENIED)
    }
  })

  it("writes an audit entry", async () => {
    const { data } = await adminClient()
      .from("audit_log")
      .select("action, actor_id")
      .eq("workspace_id", a.workspaceId)
      .eq("action", "workspace_handle_changed")
    expect(data?.length).toBeGreaterThanOrEqual(3)
  })
})

describe("convert_to_business (ST-05)", () => {
  async function plan(client: TestClient, workspaceId: string) {
    const { data, error } = await client.rpc("workspace_plan", { p_workspace_id: workspaceId }).single()
    if (error) throw new Error(`workspace_plan failed: ${error.code}`)
    return data
  }

  it("moves a Freelancer trial to the Business trial with the same end date, one way", async () => {
    const owner = await createTestUser("freelancer-trial")
    const workspaceId = await createTestWorkspace(owner, "freelancer")
    const before = await plan(owner.client, workspaceId)
    expect(before.status).toBe("trialing")

    const { data, error } = await owner.client.rpc("convert_to_business", { p_workspace_id: workspaceId })
    expect(error).toBeNull()
    expect(data).toBe(true)
    expect((await workspaceRow(workspaceId)).kind).toBe("business")

    const after = await plan(owner.client, workspaceId)
    expect(after.status).toBe("trialing")
    expect(after.plan_key).not.toBe(before.plan_key)
    expect(new Date(after.trial_ends_at!).getTime()).toBe(new Date(before.trial_ends_at!).getTime())

    const { data: audit } = await adminClient()
      .from("audit_log")
      .select("action")
      .eq("workspace_id", workspaceId)
      .in("action", ["workspace_converted", "subscription_changed"])
    expect(audit?.map((row) => row.action).sort()).toEqual(["subscription_changed", "workspace_converted"])

    const again = await owner.client.rpc("convert_to_business", { p_workspace_id: workspaceId })
    expect(again.error?.code).toBe(BAD_INPUT)
  }, 60_000)

  it("leaves a Free workspace on Free", async () => {
    const owner = await createTestUser("freelancer-free")
    const workspaceId = await createTestWorkspace(owner, "freelancer")
    await setTestPlan(workspaceId, "free", { status: "free" })
    const before = await plan(owner.client, workspaceId)

    const { data, error } = await owner.client.rpc("convert_to_business", { p_workspace_id: workspaceId })
    expect(error).toBeNull()
    expect(data).toBe(false)
    expect(await plan(owner.client, workspaceId)).toMatchObject({ plan_key: before.plan_key, status: "free" })
  }, 60_000)

  it("is the Owner's alone", async () => {
    for (const client of [a.admin.client, a.member.client, a.client.client, a.outsider.client]) {
      const { error } = await client.rpc("convert_to_business", { p_workspace_id: a.workspaceId })
      expect(error?.code).toBe(DENIED)
    }
    // The actors' workspace is already Business.
    expect((await a.owner.client.rpc("convert_to_business", { p_workspace_id: a.workspaceId })).error?.code).toBe(BAD_INPUT)
  })
})

// U12c (docs/specs/U12c-payments-documents-portal.md): document and portal
// defaults on workspace_settings.
describe("document and portal defaults (U12c)", () => {
  const schedule = (...items: [string, number, string][]) =>
    items.map(([label, percent_bp, trigger]) => ({ label, percent_bp, trigger }))

  it("starts with the plan's defaults", async () => {
    const owner = await createTestUser("documents-defaults")
    const workspaceId = await createTestWorkspace(owner)
    expect(await settingsRow(workspaceId)).toMatchObject({
      invoice_prefix: "INV",
      retainer_prefix: "RET",
      credit_note_prefix: "CN",
      receipt_prefix: "RCT",
      quotation_prefix: "QT",
      scope_prefix: "SOW",
      contract_prefix: "CTR",
      payment_terms_days: 15,
      default_payment_schedule: schedule(["On signing", 5000, "on_signing"], ["Before final files", 5000, "manual"]),
      default_terms: null,
      invoice_footer: null,
      payment_reminders_enabled: true,
      portal_show_invoices: true,
      portal_show_progress: true,
      portal_allow_messages: true,
    })
  }, 60_000)

  it("takes valid prefixes and refuses bad or shared ones", async () => {
    expect((await update(a.owner.client, { invoice_prefix: "PW26", quotation_prefix: "EST" })).error).toBeNull()
    for (const bad of ["", "inv", "INVOIC", "IN/V", "IN V"]) {
      expect((await update(a.owner.client, { invoice_prefix: bad })).error?.code).toBe(CHECK)
    }
    expect((await update(a.owner.client, { credit_note_prefix: "PW26" })).error?.code).toBe(CHECK)
    expect((await settingsRow(a.workspaceId)).invoice_prefix).toBe("PW26")
  })

  it("keeps payment terms within 0 to 180 days", async () => {
    expect((await update(a.owner.client, { payment_terms_days: 0 })).error).toBeNull()
    expect((await update(a.owner.client, { payment_terms_days: 180 })).error).toBeNull()
    expect((await update(a.owner.client, { payment_terms_days: 181 })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { payment_terms_days: -1 })).error?.code).toBe(CHECK)
  })

  it("takes a schedule that adds up to 100% and refuses any other shape", async () => {
    const good = schedule(["Advance", 4000, "on_signing"], ["Design", 3333, "manual"], ["Final", 2667, "manual"])
    expect((await update(a.owner.client, { default_payment_schedule: good })).error).toBeNull()

    const bad = [
      [],
      schedule(["Advance", 5000, "on_signing"]),
      schedule(["Advance", 5000, "on_signing"], ["Final", 5001, "manual"]),
      schedule(["Advance", 5000, "on_milestone"], ["Final", 5000, "manual"]),
      schedule([" ", 5000, "on_signing"], ["Final", 5000, "manual"]),
      [{ label: "All", percent_bp: 100.5, trigger: "manual" }],
      [{ label: "All", percent_bp: "10000", trigger: "manual" }],
      [{ label: "All", percent_bp: 10000, trigger: "manual", amount_paise: 1 }],
      Array.from({ length: 7 }, (_, i) => ({ label: `P${i}`, percent_bp: i === 0 ? 4000 : 1000, trigger: "manual" })),
      { label: "All", percent_bp: 10000, trigger: "manual" },
    ]
    for (const value of bad) {
      expect((await update(a.owner.client, { default_payment_schedule: value })).error?.code).toBe(CHECK)
    }
    expect((await settingsRow(a.workspaceId)).default_payment_schedule).toEqual(good)
  })

  it("limits terms and footer, and blanks don't count", async () => {
    expect((await update(a.owner.client, { default_terms: "Fifty percent up front.", invoice_footer: "Thank you." })).error).toBeNull()
    expect((await update(a.owner.client, { default_terms: "x".repeat(5001) })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { invoice_footer: "x".repeat(301) })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { invoice_footer: "   " })).error?.code).toBe(CHECK)
  })

  it("turns reminders on only with invoices.reminders; off always works (rule 9)", async () => {
    await addTestOverride(a.workspaceId, "invoices.reminders", { enabled: false })
    expect((await update(a.owner.client, { payment_reminders_enabled: false })).error).toBeNull()
    expect((await update(a.owner.client, { payment_reminders_enabled: true })).error?.code).toBe(NOT_IN_PLAN)
    // Saving other fields with the value unchanged is fine.
    expect((await update(a.owner.client, { payment_reminders_enabled: false, payment_terms_days: 30 })).error).toBeNull()

    await addTestOverride(a.workspaceId, "invoices.reminders", { enabled: true })
    expect((await update(a.owner.client, { payment_reminders_enabled: true })).error).toBeNull()
    expect((await settingsRow(a.workspaceId)).payment_reminders_enabled).toBe(true)
  })

  it("lets Owner and Admin change portal defaults, never gated; a Member can't", async () => {
    expect((await update(a.admin.client, { portal_show_invoices: false, portal_allow_messages: false })).error).toBeNull()
    for (const name of ["member", "client", "outsider"] as const) {
      await expectWriteDenied(clientOf(a, name), "workspace_settings", {
        op: "update",
        set: { portal_show_invoices: true, invoice_prefix: "HACK" },
        match: { workspace_id: a.workspaceId },
      })
    }
    expect(await settingsRow(a.workspaceId)).toMatchObject({ portal_show_invoices: false, portal_allow_messages: false })
  })
})
