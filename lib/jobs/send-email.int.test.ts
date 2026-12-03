import { randomUUID } from "node:crypto"
import { rm } from "node:fs/promises"
import path from "node:path"

import { InngestTestEngine } from "@inngest/test"
import { afterAll, afterEach, describe, expect, it, vi } from "vitest"

import type { EmailSender } from "@/lib/email"

// U05-AC-01–03 with Inngest's test helpers. The capture adapter writes to the
// real outbox (tests/.outbox/); this file removes only the files it created.
// @inngest/test runs a function once: it doesn't model retries or call
// onFailure, so AC-03 checks the retry setting and calls onFailure itself.

vi.mock("server-only", () => ({}))

const sentry = vi.hoisted(() => ({ captureException: vi.fn() }))
vi.mock("@sentry/nextjs", () => sentry)

const override = vi.hoisted(() => ({ sender: undefined as EmailSender | undefined }))
vi.mock("@/lib/email", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/email")>()
  return { ...actual, getEmailSender: () => override.sender ?? actual.getEmailSender() }
})

const { DEFAULT_OUTBOX_DIR, outboxFileName, readOutbox } = await import("@/lib/email/capture")
const { SEND_EMAIL_RETRIES, sendEmailJob } = await import("@/lib/jobs/send-email")

const runId = randomUUID().slice(0, 8)
const keys: string[] = []

function eventFor(suffix: string) {
  const idempotencyKey = `u05-test:${runId}:${suffix}`
  keys.push(idempotencyKey)
  return {
    name: "email/send" as const,
    data: {
      template: "test" as const,
      props: { studioName: "Meraki Studio", message: `Run ${runId} ${suffix}` },
      to: "client@example.com",
      replyTo: "studio@example.com",
      fromName: "Meraki Studio",
      idempotencyKey,
    },
  }
}

async function capturedFor(key: string) {
  return (await readOutbox()).filter((email) => email.idempotencyKey === key)
}

afterEach(() => {
  override.sender = undefined
  sentry.captureException.mockReset()
  vi.restoreAllMocks()
})

afterAll(async () => {
  await Promise.all(keys.map((key) => rm(path.join(DEFAULT_OUTBOX_DIR, outboxFileName(key)), { force: true })))
})

describe("email/send", () => {
  it("U05-AC-01: a test email lands in the capture outbox with HTML and plain text", async () => {
    const event = eventFor("ac01")
    const t = new InngestTestEngine({ function: sendEmailJob, events: [event] })
    const { result, error } = await t.execute()
    expect(error).toBeUndefined()
    expect(result).toEqual({ id: expect.stringMatching(/^capture_/) })

    const [email, ...rest] = await capturedFor(event.data.idempotencyKey)
    expect(rest).toEqual([])
    expect(email).toMatchObject({ to: "client@example.com", replyTo: "studio@example.com", subject: "Test email" })
    expect(email?.html).toContain(`Run ${runId} ac01`)
    expect(email?.html).toContain("<html")
    expect(email?.text).toContain(`Run ${runId} ac01`)
    expect(email?.text).not.toContain("<")
  })

  it("U05-AC-02: two runs with one idempotency key deliver one email", async () => {
    const event = eventFor("ac02")
    const second = { ...event, data: { ...event.data, props: { message: "A different body" } } }

    const first = await new InngestTestEngine({ function: sendEmailJob, events: [event] }).execute()
    const again = await new InngestTestEngine({ function: sendEmailJob, events: [second] }).execute()
    expect(first.error).toBeUndefined()
    expect(again.error).toBeUndefined()
    expect(again.result).toEqual(first.result)

    const captured = await capturedFor(event.data.idempotencyKey)
    expect(captured).toHaveLength(1)
    expect(captured[0]?.text).toContain(`Run ${runId} ac02`)
    // Inngest itself also drops the repeat: event ID and function idempotency.
    expect(sendEmailJob.opts.idempotency).toBe("event.data.idempotencyKey")
  })

  it("U05-AC-03: a failing send fails the step for retry, then onFailure reports to Sentry", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    const send = vi.fn().mockResolvedValue({ ok: false, error: { code: "EXTERNAL", message: "x", requestId: "r" } })
    override.sender = { transport: "resend", send }

    const event = eventFor("ac03")
    const { error, state } = await new InngestTestEngine({ function: sendEmailJob, events: [event] }).execute()
    expect(send).toHaveBeenCalledTimes(1)
    expect(error).toBeDefined()
    expect(Object.values(state).length).toBeGreaterThan(0)
    // Retryable (not a NonRetriableError), with backoff, four times.
    expect(String((error as { name?: string })?.name ?? "")).not.toBe("NonRetriableError")
    expect(sendEmailJob.opts.retries).toBe(SEND_EMAIL_RETRIES)
    expect(SEND_EMAIL_RETRIES).toBe(4)
    expect(await capturedFor(event.data.idempotencyKey)).toEqual([])

    // After the last retry Inngest calls onFailure with the original event.
    expect(sendEmailJob.opts.onFailure).toBeTypeOf("function")
    const failure = new Error("Email send failed: EXTERNAL")
    await sendEmailJob.opts.onFailure?.({ error: failure, event: { data: { event } } } as never)
    expect(sentry.captureException).toHaveBeenCalledWith(failure, {
      tags: { job: "email-send", template: "test" },
      extra: { idempotencyKey: event.data.idempotencyKey },
    })
    const logged = log.mock.calls.flat().join(" ")
    expect(logged).toContain("email.send_failed")
    expect(logged).not.toContain("client@example.com")
    expect(JSON.stringify(sentry.captureException.mock.calls)).not.toContain("client@example.com")
  })

  it("doesn't retry props that can't render", async () => {
    const event = eventFor("bad-props")
    const bad = { ...event, data: { ...event.data, props: { message: "" } } }
    const { error } = await new InngestTestEngine({ function: sendEmailJob, events: [bad] }).execute()
    expect((error as { name?: string })?.name).toBe("NonRetriableError")
    expect(await capturedFor(event.data.idempotencyKey)).toEqual([])
  })
})
