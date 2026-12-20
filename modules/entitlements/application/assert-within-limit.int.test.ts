import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import {
  addTestAddon,
  cleanup,
  createTestInvitation,
  createTestUser,
  createTestWorkspace,
  setTestPlan,
  type TestUser,
} from "@/tests/fixtures/factories"

// assertWithinLimit and loadEntitlements on DEV (U10): the TypeScript check
// reads the database's effective limit and live usage, and a limit error from
// the database (accept_invitation's seat check) reads the same.

vi.mock("server-only", () => ({}))

const { assertWithinLimit, limitReachedFromDb } = await import("./assert-within-limit")
const { loadEntitlements } = await import("./load-entitlements")

let owner: TestUser
let outsider: TestUser
let joiner: TestUser
let workspaceId: string

function ctx(user: TestUser) {
  return { supabase: user.client, workspaceId, requestId: "req-limit-test" }
}

beforeAll(async () => {
  owner = await createTestUser("limit-owner")
  outsider = await createTestUser("limit-outsider")
  joiner = await createTestUser("limit-joiner")
  workspaceId = await createTestWorkspace(owner)
}, 90_000)

afterAll(cleanup)

describe("loadEntitlements", () => {
  it("returns every feature for staff, with live seat usage", async () => {
    await setTestPlan(workspaceId, "studio")
    const result = await loadEntitlements(ctx(owner))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data["seats.included"]).toMatchObject({ kind: "limit", limit: 5, used: 1 })
    expect(result.data["leads"]).toMatchObject({ kind: "flag", enabled: true })
  })

  it("says FORBIDDEN to someone outside the workspace", async () => {
    const result = await loadEntitlements(ctx(outsider))
    expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })
  })
})

describe("assertWithinLimit", () => {
  it("allows what fits and refuses what doesn't, with a sentence about the limit", async () => {
    await setTestPlan(workspaceId, "studio")
    expect(await assertWithinLimit({ ...ctx(owner), key: "seats.included" })).toEqual({ ok: true, data: undefined })
    const over = await assertWithinLimit({ ...ctx(owner), key: "seats.included", adding: 5 })
    expect(over).toMatchObject({
      ok: false,
      error: { code: "LIMIT_REACHED", message: "You've used all 5 seats. Upgrade to add more.", requestId: "req-limit-test" },
    })
  })

  it("follows a plan change and an add-on with no code change (U10-AC-01)", async () => {
    await setTestPlan(workspaceId, "free")
    const full = await assertWithinLimit({ ...ctx(owner), key: "seats.included" })
    expect(full).toMatchObject({ ok: false, error: { code: "LIMIT_REACHED", message: "You've used your only seat. Upgrade to add more." } })

    await addTestAddon(workspaceId, "seats.included", 1)
    expect((await assertWithinLimit({ ...ctx(owner), key: "seats.included" })).ok).toBe(true)
  })
})

describe("limitReachedFromDb", () => {
  it("turns the seat check in accept_invitation into LIMIT_REACHED", async () => {
    // An account owns one workspace, so this one needs its own Owner.
    const tightOwner = await createTestUser("limit-tight-owner")
    const tight = await createTestWorkspace(tightOwner)
    await setTestPlan(tight, "free")
    const { token } = await createTestInvitation(tight, { kind: "member", email: joiner.email, role: "member" })
    const { error } = await joiner.client.rpc("accept_invitation", { p_token: token })
    expect(error?.code).toBe("53400")
    expect(limitReachedFromDb(error, "req-limit-test")).toMatchObject({ ok: false, error: { code: "LIMIT_REACHED" } })
  })

  it("leaves other errors alone", () => {
    expect(limitReachedFromDb({ code: "42501" }, "req")).toBeNull()
    expect(limitReachedFromDb(null, "req")).toBeNull()
  })
})
