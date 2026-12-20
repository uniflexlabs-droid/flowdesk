import { rm } from "node:fs/promises"
import path from "node:path"

import { InngestTestEngine } from "@inngest/test"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import type { EmailSendData } from "@/lib/email"
import {
  addMember,
  addTestOverride,
  anonymousClient,
  cleanup,
  createTestAccount,
  createTestUser,
  createTestWorkspace,
  runId,
  setTestPlan,
  type TestUser,
} from "@/tests/fixtures/factories"

// U11a use cases against DEV (docs/specs/U11a-team-invites-data.md): invite
// and resend queue the invite email (fed to the real email/send job, so it
// lands in the capture outbox), copy-link returns a working link without
// email, database refusals come back as Result codes, the rate limit holds,
// and invite_sent, invite_accepted and member_removed are tracked.

vi.mock("server-only", () => ({}))

const track = vi.fn(async () => {})
vi.mock("@/lib/analytics", () => ({ track: (...args: unknown[]) => track(...(args as [])) }))

const queued = vi.hoisted(() => ({ events: [] as EmailSendData[] }))
vi.mock("@/lib/email", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/email")>()
  return {
    ...actual,
    sendEmail: async (data: EmailSendData) => {
      queued.events.push(data)
    },
  }
})

const { DEFAULT_OUTBOX_DIR, outboxFileName, readOutbox } = await import("@/lib/email/capture")
const { sendEmailJob } = await import("@/lib/jobs/send-email")
const team = await import("../server")

let owner: TestUser
let admin: TestUser
let member: TestUser
let workspaceId: string
const outboxKeys: string[] = []
let n = 0
const email = (label: string) => `u11-int-${runId}-${label}-${++n}@example.test`

const ctx = (user: TestUser, ws = workspaceId) => ({
  supabase: user.client,
  userId: user.userId,
  workspaceId: ws,
  requestId: "req-u11-int",
})

const tokenFrom = (url: string) => decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "")

beforeAll(async () => {
  ;[owner, admin, member] = await Promise.all([createTestUser("int-owner"), createTestUser("int-admin"), createTestUser("int-member")])
  workspaceId = await createTestWorkspace(owner)
  await setTestPlan(workspaceId, "agency")
  await Promise.all([addMember(workspaceId, admin, "admin"), addMember(workspaceId, member, "member")])
}, 90_000)

beforeEach(() => {
  track.mockClear()
  queued.events.length = 0
})

afterAll(async () => {
  await Promise.all(outboxKeys.map((key) => rm(path.join(DEFAULT_OUTBOX_DIR, outboxFileName(key)), { force: true })))
  await cleanup()
}, 60_000)

describe("inviteMember", () => {
  it("saves the invite, queues one email whose link works, and tracks invite_sent", async () => {
    const joiner = await createTestUser("int-joiner")
    const result = await team.inviteMember(ctx(admin), { name: "Asha", email: joiner.email, jobTitle: "Designer", role: "member" })
    expect(result).toEqual({ ok: true, data: { invitationId: expect.any(String), resent: false } })

    expect(queued.events).toHaveLength(1)
    const [event] = queued.events
    if (!event) return
    expect(event).toMatchObject({ template: "member-invite", to: joiner.email })
    expect(event.idempotencyKey).not.toContain(joiner.email)
    expect(event.props).toMatchObject({ access: "Member", expiresOn: expect.stringMatching(/^\d{2} [A-Z][a-z]{2} \d{4}$/) })

    // The real send job renders it into the capture outbox.
    outboxKeys.push(event.idempotencyKey)
    const sent = await new InngestTestEngine({ function: sendEmailJob, events: [{ name: "email/send" as const, data: event }] }).execute()
    expect(sent.error).toBeUndefined()
    const [captured] = (await readOutbox()).filter((mail) => mail.idempotencyKey === event.idempotencyKey)
    expect(captured?.to).toBe(joiner.email)
    expect(captured?.text).toContain("You'll join as a Member.")

    expect(track).toHaveBeenCalledWith("invite_sent", expect.objectContaining({ workspaceId, kind: "member", role: "member", channel: "email", resent: false }))

    // The emailed link joins the invited account and lands on its role's page.
    const token = tokenFrom(String(event.props.inviteUrl))
    track.mockClear()
    const accepted = await team.acceptInvite({ supabase: joiner.client, userId: joiner.userId, requestId: "req-u11-int" }, { token })
    expect(accepted.ok && accepted.data).toMatchObject({ workspaceId, role: "member", path: expect.stringMatching(/^\/w\/[a-z0-9-]+\//) })
    expect(track).toHaveBeenCalledWith("invite_accepted", expect.objectContaining({ workspaceId, kind: "member", role: "member", days_since_sent: 0 }))

    // Again (double click, retry): same membership, not tracked twice (SI-AC-08).
    track.mockClear()
    const again = await team.acceptInvite({ supabase: joiner.client, userId: joiner.userId, requestId: "req-u11-int" }, { token })
    expect(again.ok).toBe(true)
    expect(track).not.toHaveBeenCalled()
  })

  it("maps the database's refusals to Result codes", async () => {
    const adminInvite = await team.inviteMember(ctx(admin), { name: "X", email: email("a"), jobTitle: null, role: "admin" })
    expect(adminInvite).toMatchObject({ ok: false, error: { code: "FORBIDDEN", message: "Only the Owner can invite an Admin" } })

    const byMember = await team.inviteMember(ctx(member), { name: "X", email: email("m"), jobTitle: null, role: "member" })
    expect(byMember).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })

    const existing = await team.inviteMember(ctx(owner), { name: "X", email: member.email, jobTitle: null, role: "member" })
    expect(existing).toMatchObject({ ok: false, error: { code: "CONFLICT", message: "Already in this workspace" } })

    expect(queued.events).toEqual([])
    expect(track).not.toHaveBeenCalled()
  })

  it("says LIMIT_REACHED with the seat count when the seats are full (U11-AC-02)", async () => {
    const soloOwner = await createTestUser("int-seats")
    const ws = await createTestWorkspace(soloOwner)
    await setTestPlan(ws, "agency")
    await addTestOverride(ws, "seats.included", { limitValue: 1 })
    const result = await team.inviteMember(ctx(soloOwner, ws), { name: "X", email: email("seat"), jobTitle: null, role: "member" })
    expect(result).toMatchObject({ ok: false, error: { code: "LIMIT_REACHED", message: expect.stringContaining("seat") } })
  })

  it("rate-limits invites to one address (PG-02 §9)", async () => {
    const to = email("limit")
    for (let i = 0; i < team.INVITE_LIMITS.perEmail.maxHits; i++) {
      expect((await team.inviteMember(ctx(owner), { name: "X", email: to, jobTitle: null, role: "member" })).ok).toBe(true)
    }
    const over = await team.inviteMember(ctx(owner), { name: "X", email: to, jobTitle: null, role: "member" })
    expect(over).toMatchObject({ ok: false, error: { code: "RATE_LIMITED" } })
  })
})

describe("resendInvite", () => {
  it("emails a new link, or returns one to copy without email; each kills the one before (SI-BR-03)", async () => {
    const joiner = await createTestUser("int-copy")
    const invited = await team.inviteMember(ctx(owner), { name: "Ravi", email: joiner.email, jobTitle: null, role: "admin" })
    if (!invited.ok) throw new Error("invite failed")
    const firstToken = tokenFrom(String(queued.events[0]?.props.inviteUrl))

    queued.events.length = 0
    const resent = await team.resendInvite(ctx(owner), { invitationId: invited.data.invitationId, channel: "email" })
    expect(resent).toMatchObject({ ok: true, data: { link: null } })
    expect(queued.events).toHaveLength(1)
    expect(queued.events[0]?.props).toMatchObject({ access: "Admin" })
    const secondToken = tokenFrom(String(queued.events[0]?.props.inviteUrl))
    expect(secondToken).not.toBe(firstToken)

    queued.events.length = 0
    track.mockClear()
    const copied = await team.resendInvite(ctx(owner), { invitationId: invited.data.invitationId, channel: "copied_link" })
    expect(copied.ok && copied.data.link).toMatch(/\/invite\/[A-Za-z0-9_-]{43}$/)
    expect(queued.events).toEqual([])
    expect(track).toHaveBeenCalledWith("invite_sent", expect.objectContaining({ channel: "copied_link", role: "admin", resent: true }))

    const anon = anonymousClient()
    for (const dead of [firstToken, secondToken]) {
      expect((await anon.rpc("peek_invitation", { p_token: dead })).data?.[0]?.state).toBe("unusable")
    }
    const link = copied.ok ? copied.data.link : null
    const accepted = await team.acceptInvite(
      { supabase: joiner.client, userId: joiner.userId, requestId: "req-u11-int" },
      { token: tokenFrom(link ?? "") },
    )
    expect(accepted).toMatchObject({ ok: true, data: { role: "admin" } })
  })

  it("won't let an Admin resend or cancel an Admin invite (U11-AC-01)", async () => {
    const invited = await team.inviteMember(ctx(owner), { name: "X", email: email("adm"), jobTitle: null, role: "admin" })
    if (!invited.ok) throw new Error("invite failed")
    expect(await team.resendInvite(ctx(admin), { invitationId: invited.data.invitationId, channel: "copied_link" })).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    })
    expect(await team.cancelInvite(ctx(admin), { invitationId: invited.data.invitationId })).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    })
    expect(await team.cancelInvite(ctx(owner), { invitationId: invited.data.invitationId })).toEqual({ ok: true, data: undefined })
  })
})

describe("acceptInvite and previewInvite", () => {
  it("refuses the wrong account and an unusable link with PG-02 §5.3's words", async () => {
    const intended = await createTestAccount("int-intended")
    const wrong = await createTestUser("int-wrong")
    const invited = await team.inviteMember(ctx(owner), { name: "X", email: intended.email, jobTitle: null, role: "member" })
    if (!invited.ok) throw new Error("invite failed")
    const token = tokenFrom(String(queued.events[0]?.props.inviteUrl))

    const preview = await team.previewInvite({ supabase: anonymousClient(), ip: `10.${n}.0.1`, requestId: "req-u11-int" }, { token })
    expect(preview).toMatchObject({ ok: true, data: { state: "pending", email: intended.email, role: "member", kind: "member" } })

    const asWrong = await team.acceptInvite({ supabase: wrong.client, userId: wrong.userId, requestId: "req-u11-int" }, { token })
    expect(asWrong).toMatchObject({ ok: false, error: { code: "FORBIDDEN", message: team.INVITE_WRONG_EMAIL_MESSAGE } })

    const unknown = await team.acceptInvite({ supabase: wrong.client, userId: wrong.userId, requestId: "req-u11-int" }, { token: "x".repeat(43) })
    expect(unknown).toMatchObject({ ok: false, error: { code: "NOT_FOUND", message: team.INVITE_UNUSABLE_MESSAGE } })
  })
})

describe("acceptInvite with a name, and loadInvitePage (U11c)", () => {
  const profileName = async (user: TestUser) =>
    (await user.client.from("profiles").select("full_name").eq("id", user.userId).single()).data?.full_name ?? null

  it("saves a new invitee's name once, never over one they have, and a retry joins once", async () => {
    const joiner = await createTestUser("int-named")
    expect(await profileName(joiner)).toBeNull()
    const invited = await team.inviteMember(ctx(owner), { name: "Typed by owner", email: joiner.email, jobTitle: null, role: "member" })
    if (!invited.ok) throw new Error("invite failed")
    const token = tokenFrom(String(queued.events[0]?.props.inviteUrl))
    const page = { supabase: joiner.client, ip: `10.${n}.1.1`, requestId: "req-u11-int" }

    // Before joining: the Accept screen, asking for a name.
    expect(await team.loadInvitePage(page, { token })).toMatchObject({
      ok: true,
      data: { screen: "accept", needsName: true, invite: { email: joiner.email, role: "member", kind: "member" } },
    })

    const as = { supabase: joiner.client, userId: joiner.userId, requestId: "req-u11-int" }
    const first = await team.acceptInvite(as, { token, fullName: "Asha Rao" })
    expect(first).toMatchObject({ ok: true, data: { workspaceId, role: "member" } })
    expect(await profileName(joiner)).toBe("Asha Rao")

    // A retry (SI-AC-08) with another name changes neither the name nor the membership.
    const again = await team.acceptInvite(as, { token, fullName: "Someone Else" })
    expect(again).toEqual(first)
    expect(await profileName(joiner)).toBe("Asha Rao")

    // Afterwards the link goes to the landing page (SI-BR-05).
    expect(await team.loadInvitePage(page, { token })).toEqual({
      ok: true,
      data: { screen: "redirect", path: first.ok ? first.data.path : "" },
    })
  })

  it("shows the signed-out, wrong-account and unusable screens", async () => {
    const intended = await createTestAccount("int-page-intended")
    const wrong = await createTestUser("int-page-wrong")
    const invited = await team.inviteMember(ctx(owner), { name: "X", email: intended.email, jobTitle: null, role: "admin" })
    if (!invited.ok) throw new Error("invite failed")
    const token = tokenFrom(String(queued.events[0]?.props.inviteUrl))
    const page = (supabase: TestUser["client"]) => ({ supabase, ip: `10.${n}.2.1`, requestId: "req-u11-int" })

    expect(await team.loadInvitePage(page(anonymousClient()), { token })).toMatchObject({
      ok: true,
      data: { screen: "signed-out", invite: { email: intended.email, role: "admin" } },
    })
    const asWrong = await team.loadInvitePage(page(wrong.client), { token }, { viaGoogle: true })
    expect(asWrong).toMatchObject({ ok: true, data: { screen: "wrong-account", viaGoogle: true } })
    // PG-02 §9: the other account sees the address masked, never whole.
    expect(JSON.stringify(asWrong)).not.toContain(intended.email)

    expect(await team.loadInvitePage(page(anonymousClient()), { token: "x".repeat(43) })).toEqual({
      ok: true,
      data: { screen: "unusable" },
    })
  })
})

describe("team members", () => {
  it("lists the team, invites and seats; removing a member tracks member_removed", async () => {
    const person = await createTestAccount("int-remove")
    await addMember(workspaceId, person, "member")

    const loaded = await team.loadTeam(ctx(admin))
    if (!loaded.ok) throw new Error(`loadTeam failed: ${loaded.error.code}`)
    expect(loaded.data.members.map((m) => m.role)[0]).toBe("owner")
    expect(loaded.data.members.find((m) => m.userId === person.userId)?.email).toBe(person.email)
    expect(loaded.data.invites.length).toBeGreaterThan(0)
    expect(loaded.data.seats.used).toBe(loaded.data.members.length + loaded.data.invites.filter((i) => i.state === "pending").length)

    // Members see the team but no invites.
    const asMember = await team.loadTeam(ctx(member))
    expect(asMember.ok && asMember.data.invites).toEqual([])

    expect(await team.removeMember(ctx(admin), { userId: person.userId })).toEqual({ ok: true, data: undefined })
    expect(track).toHaveBeenCalledWith("member_removed", expect.objectContaining({ workspaceId, role: "member" }))
    expect(await team.removeMember(ctx(admin), { userId: owner.userId })).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN", message: "The Owner can't be removed" },
    })
  })

  it("updates access and transfers ownership through the database's rules", async () => {
    const promoted = await createTestAccount("int-promote")
    await addMember(workspaceId, promoted, "member")
    expect(await team.updateMember(ctx(admin), { userId: promoted.userId, role: "admin", jobTitle: null })).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    })
    expect(await team.updateMember(ctx(owner), { userId: promoted.userId, role: "admin", jobTitle: "Lead" })).toEqual({ ok: true, data: undefined })
    expect(await team.transferOwnership(ctx(admin), { userId: promoted.userId })).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })
  })
})
