import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import {
  addMember,
  addTestOverride,
  adminClient,
  cleanup,
  createTestUser,
  createTestWorkspace,
  runId,
  type TestUser,
} from "@/tests/fixtures/factories"

// U12a use cases against DEV (docs/specs/U12a-workspace-business-data.md):
// happy paths, database refusals as Result codes, the handle-change rate
// limit, logo replacement deleting the old file, an old handle's deep link
// moving to the new handle (U12-AC-02), and settings_updated and
// workspace_converted tracked.

vi.mock("server-only", () => ({}))

const track = vi.fn(async () => {})
vi.mock("@/lib/analytics", () => ({ track: (...args: unknown[]) => track(...(args as [])) }))

const settings = await import("../server")
const { businessSchema, workspaceSchema } = await import("../schemas")
const { loadMembership } = await import("@/lib/auth/guards")
const { movedHandlePath } = await import("@/lib/auth/handle-path")
const { rateLimitKey } = await import("@/lib/rate-limit")

let owner: TestUser
let admin: TestUser
let member: TestUser
let client: TestUser
let workspaceId: string
const limitKeys: string[] = []

const ctx = (user: TestUser, ws = workspaceId) => ({
  supabase: user.client,
  userId: user.userId,
  workspaceId: ws,
  requestId: "req-u12-int",
})

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

beforeAll(async () => {
  ;[owner, admin, member, client] = await Promise.all([
    createTestUser("set-owner"),
    createTestUser("set-admin"),
    createTestUser("set-member"),
    createTestUser("set-client"),
  ])
  workspaceId = await createTestWorkspace(owner)
  await Promise.all([
    addMember(workspaceId, admin, "admin"),
    addMember(workspaceId, member, "member"),
    addMember(workspaceId, client, "client"),
  ])
  limitKeys.push(rateLimitKey("handle_change", `ws:${workspaceId}`))
}, 90_000)

beforeEach(() => {
  track.mockClear()
})

afterAll(async () => {
  await adminClient().from("rate_limits").delete().in("key", limitKeys)
  await cleanup()
}, 60_000)

describe("loadSettings", () => {
  it("gives staff the workspace, business details, branding and working hours", async () => {
    const result = await settings.loadSettings(ctx(member))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.workspace).toMatchObject({ id: workspaceId, kind: "business", timeZone: "Asia/Kolkata" })
    expect(result.data.business).toMatchObject({ gstRegistered: false, defaultGstRateBp: 1800, complete: false })
    expect(result.data.workingHours).toEqual({ days: [1, 2, 3, 4, 5, 6], startsAt: "10:00", endsAt: "19:00" })
    expect(result.data.branding).toMatchObject({ logoPath: null, logoUrl: null, brandColor: null })
  })

  it("is NOT_FOUND for a client", async () => {
    const result = await settings.loadSettings(ctx(client))
    expect(result.ok).toBe(false)
  })
})

describe("updateWorkspace", () => {
  it("saves name, time zone and working hours, and tracks the section", async () => {
    const input = workspaceSchema.parse({
      name: `Settings ${runId}`,
      timeZone: "Asia/Kolkata",
      workingDays: [1, 2, 3, 4, 5],
      workStartsAt: "09:30",
      workEndsAt: "18:00",
    })
    expect(await settings.updateWorkspace(ctx(admin), input)).toEqual({ ok: true, data: undefined })
    const loaded = await settings.loadSettings(ctx(owner))
    expect(loaded.ok && loaded.data.workspace.name).toBe(`Settings ${runId}`)
    expect(loaded.ok && loaded.data.workingHours).toEqual({ days: [1, 2, 3, 4, 5], startsAt: "09:30", endsAt: "18:00" })
    expect(track).toHaveBeenCalledWith("settings_updated", expect.objectContaining({ workspaceId, section: "workspace" }))
  })

  it("is FORBIDDEN for a Member, and VALIDATION with the database's words for a bad time zone", async () => {
    const input = { name: "Hijack", timeZone: "Asia/Kolkata", workingDays: [1] as (1)[], workStartsAt: "10:00", workEndsAt: "19:00" }
    const forbidden = await settings.updateWorkspace(ctx(member), input)
    expect(!forbidden.ok && forbidden.error.code).toBe("FORBIDDEN")
    const badZone = await settings.updateWorkspace(ctx(owner), { ...input, timeZone: "Mars/Base" })
    expect(!badZone.ok && badZone.error).toMatchObject({ code: "VALIDATION", message: "Pick a time zone from the list" })
    expect(track).not.toHaveBeenCalled()
  })
})

describe("updateBusiness", () => {
  const input = businessSchema.parse({
    legalName: "Pixel Works LLP",
    addressLine1: "12 Hill Road",
    city: "Mumbai",
    stateCode: "27",
    pinCode: "400050",
    gstRegistered: true,
    gstin: "27AAPFU0939F1ZV",
    pan: "AAPFU0939F",
    defaultSacCode: "998391",
    defaultGstRateBp: 1800,
  })

  it("saves the details; the business is then complete", async () => {
    expect((await settings.updateBusiness(ctx(owner), input)).ok).toBe(true)
    const loaded = await settings.loadSettings(ctx(owner))
    expect(loaded.ok && loaded.data.business).toMatchObject({ legalName: "Pixel Works LLP", gstin: "27AAPFU0939F1ZV", complete: true })
    expect(track).toHaveBeenCalledWith("settings_updated", expect.objectContaining({ section: "business" }))
  })

  it("is FORBIDDEN for a Member and VALIDATION for a GSTIN of another state that skipped the schema", async () => {
    const forbidden = await settings.updateBusiness(ctx(member), input)
    expect(!forbidden.ok && forbidden.error.code).toBe("FORBIDDEN")
    const otherState = await settings.updateBusiness(ctx(owner), { ...input, stateCode: "29" })
    expect(!otherState.ok && otherState.error.code).toBe("VALIDATION")
  })
})

describe("changeHandle (ST-04, U12-AC-02)", () => {
  it("moves the workspace, and an old deep link lands on the same page under the new handle", async () => {
    const before = await settings.loadSettings(ctx(owner))
    if (!before.ok) throw new Error("load failed")
    const oldHandle = before.data.workspace.handle
    const newHandle = `u12-int-${runId}`.toLowerCase()
    const result = await settings.changeHandle(ctx(owner), { handle: newHandle })
    expect(result).toEqual({ ok: true, data: { handle: newHandle } })
    expect(track).toHaveBeenCalledWith("settings_updated", expect.objectContaining({ section: "handle" }))

    const lookup = await loadMembership(member.client, member.userId, oldHandle)
    expect(lookup).toEqual({ status: "moved", handle: newHandle })
    if (lookup.status !== "moved") return
    expect(movedHandlePath(`/w/${oldHandle}/settings/team?invite=1`, oldHandle, lookup.handle)).toBe(
      `/w/${newHandle}/settings/team?invite=1`,
    )
  })

  it("is CONFLICT with the database's words for a taken handle", async () => {
    const other = await createTestUser("set-other")
    const otherWs = await createTestWorkspace(other)
    const loaded = await settings.loadSettings(ctx(other, otherWs))
    if (!loaded.ok) throw new Error("load failed")
    const taken = await settings.changeHandle(ctx(owner), { handle: loaded.data.workspace.handle })
    expect(!taken.ok && taken.error).toMatchObject({ code: "CONFLICT", message: "This handle is taken" })
  }, 60_000)

  it("is RATE_LIMITED after five changes in a day", async () => {
    const codes: string[] = []
    for (let i = 0; i < 6; i++) {
      const result = await settings.changeHandle(ctx(owner), { handle: `u12-int-${runId}-${i}`.toLowerCase() })
      codes.push(result.ok ? "ok" : result.error.code)
    }
    // Two changes above already counted against today's five.
    expect(codes.filter((code) => code === "ok").length).toBe(3)
    expect(codes.slice(3)).toEqual(["RATE_LIMITED", "RATE_LIMITED", "RATE_LIMITED"])
  })
})

describe("branding", () => {
  it("refuses a brand colour without branding.portal, then saves it with it", async () => {
    await addTestOverride(workspaceId, "branding.portal", { enabled: false })
    const refused = await settings.updateBrandColor(ctx(owner), { brandColor: "violet" })
    expect(!refused.ok && refused.error).toMatchObject({ code: "LIMIT_REACHED", message: settings.BRANDING_NOT_IN_PLAN_MESSAGE })

    await addTestOverride(workspaceId, "branding.portal", { enabled: true })
    expect((await settings.updateBrandColor(ctx(admin), { brandColor: "violet" })).ok).toBe(true)
    const loaded = await settings.loadSettings(ctx(owner))
    expect(loaded.ok && loaded.data.branding).toMatchObject({ brandColor: "violet", canBrand: true })
  })

  it("uploads, replaces and removes a logo, deleting the files it no longer uses", async () => {
    const bucket = owner.client.storage.from("branding")
    const upload = async () => {
      const created = await settings.createLogoUpload(ctx(owner), { contentType: "image/png", size: PNG.length })
      if (!created.ok) throw new Error(`createLogoUpload: ${created.error.code}`)
      const sent = await bucket.uploadToSignedUrl(created.data.path, created.data.token, PNG, { contentType: "image/png" })
      expect(sent.error).toBeNull()
      return created.data.path
    }

    const first = await upload()
    expect(first).toMatch(new RegExp(`^${workspaceId}/branding/[0-9a-f-]{36}\\.png$`))
    expect((await settings.saveLogo(ctx(owner), { path: first })).ok).toBe(true)
    const loaded = await settings.loadSettings(ctx(owner))
    expect(loaded.ok && loaded.data.branding.logoUrl).toContain(`/storage/v1/object/public/branding/${first}`)

    const second = await upload()
    expect((await settings.saveLogo(ctx(owner), { path: second })).ok).toBe(true)
    expect((await bucket.exists(first)).data).toBe(false)

    expect((await settings.removeLogo(ctx(owner))).ok).toBe(true)
    expect((await bucket.exists(second)).data).toBe(false)
    const after = await settings.loadSettings(ctx(owner))
    expect(after.ok && after.data.branding.logoPath).toBeNull()
  })

  it("refuses a Member an upload URL, and a path from another folder or never uploaded", async () => {
    const memberUpload = await settings.createLogoUpload(ctx(member), { contentType: "image/png", size: 10 })
    expect(!memberUpload.ok && memberUpload.error.code).toBe("FORBIDDEN")
    const elsewhere = await settings.saveLogo(ctx(owner), { path: `${workspaceId}/files/logo.png` })
    expect(!elsewhere.ok && elsewhere.error.code).toBe("VALIDATION")
    const missing = await settings.saveLogo(ctx(owner), { path: `${workspaceId}/branding/never-uploaded.png` })
    expect(!missing.ok && missing.error.code).toBe("VALIDATION")
  })
})

describe("convertToBusiness (ST-05)", () => {
  it("converts a Freelancer workspace, moves its trial and tracks it", async () => {
    const freelancer = await createTestUser("set-freelancer")
    const ws = await createTestWorkspace(freelancer, "freelancer")
    const result = await settings.convertToBusiness(ctx(freelancer, ws))
    expect(result).toEqual({ ok: true, data: { trialMoved: true } })
    expect(track).toHaveBeenCalledWith("workspace_converted", expect.objectContaining({ workspaceId: ws, trialMoved: true }))

    const again = await settings.convertToBusiness(ctx(freelancer, ws))
    expect(!again.ok && again.error).toMatchObject({ code: "VALIDATION", message: "This workspace is already a Business workspace" })
  }, 60_000)

  it("is FORBIDDEN for an Admin", async () => {
    const result = await settings.convertToBusiness(ctx(admin))
    expect(!result.ok && result.error).toMatchObject({ code: "FORBIDDEN", message: "Only the Owner can switch to Business" })
  })
})
