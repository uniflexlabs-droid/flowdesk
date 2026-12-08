import { rm } from "node:fs/promises"
import path from "node:path"

import { InngestTestEngine } from "@inngest/test"
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"

import type { EmailSendData } from "@/lib/email"
import { cleanup, createTestUser, createTestWorkspace, setTestPlan } from "@/tests/fixtures/factories"

// EN-02 and U10-AC-03 against DEV: a trial that has ended moves to Free, and
// the Owner is told. sendEmail is captured and the event is fed to the real
// email/send job, so the email lands in the capture outbox (tests/.outbox/).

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
const { lapseTrialsJob } = await import("@/lib/jobs/lapse-trials")

const keys: string[] = []

beforeEach(() => {
  track.mockClear()
  queued.events.length = 0
})

afterAll(async () => {
  await Promise.all(keys.map((key) => rm(path.join(DEFAULT_OUTBOX_DIR, outboxFileName(key)), { force: true })))
  await cleanup()
}, 60_000)

describe("trials-lapse job", () => {
  it("U10-AC-03: a trial that ended moves to Free, the Owner gets an email, and trial_ended is tracked once", async () => {
    const owner = await createTestUser("job-owner")
    const workspaceId = await createTestWorkspace(owner, "business")
    await setTestPlan(workspaceId, "studio", { status: "trialing", trialEndsAt: new Date(Date.now() - 1_000) })

    const first = await new InngestTestEngine({ function: lapseTrialsJob }).execute()
    expect(first.error).toBeUndefined()
    expect((first.result as { lapsed: number }).lapsed).toBeGreaterThanOrEqual(1)

    const plan = await owner.client.rpc("workspace_plan", { p_workspace_id: workspaceId })
    expect(plan.data?.[0]?.plan_key).toBe("free")

    const mine = queued.events.filter((event) => event.idempotencyKey === `trial-ended:${workspaceId}`)
    expect(mine).toHaveLength(1)
    const [event] = mine
    if (!event) return
    expect(event).toMatchObject({ template: "trial-ended", to: owner.email })
    expect(event.props).toMatchObject({ planName: "Free", workspaceUrl: expect.stringMatching(/\/w\/[a-z0-9-]+$/) })

    keys.push(event.idempotencyKey)
    const sent = await new InngestTestEngine({
      function: sendEmailJob,
      events: [{ name: "email/send" as const, data: event }],
    }).execute()
    expect(sent.error).toBeUndefined()
    const [email] = (await readOutbox()).filter((captured) => captured.idempotencyKey === event.idempotencyKey)
    expect(email).toMatchObject({ to: owner.email, subject: "Your trial has ended" })
    expect(email?.text).toContain("is now on the Free plan")

    expect(track).toHaveBeenCalledWith("trial_ended", { workspaceId, moved_to: "free" })

    // A second run finds nothing to move for this workspace and sends nothing.
    queued.events.length = 0
    track.mockClear()
    const second = await new InngestTestEngine({ function: lapseTrialsJob }).execute()
    expect(second.error).toBeUndefined()
    expect(queued.events.filter((e) => e.idempotencyKey === `trial-ended:${workspaceId}`)).toEqual([])
    expect(track).not.toHaveBeenCalledWith("trial_ended", expect.objectContaining({ workspaceId }))
  })
})
