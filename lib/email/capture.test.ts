import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const { createCaptureSender, outboxFileName, readOutbox } = await import("@/lib/email/capture")

const email = {
  to: "asha@example.com",
  subject: "Hello",
  html: "<p>Hello</p>",
  text: "Hello",
  idempotencyKey: "invoice:9f1c/issued",
}

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "outbox-"))
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe("capture adapter", () => {
  it("writes one file with HTML and plain text", async () => {
    const result = await createCaptureSender(dir).send(email)
    expect(result.ok).toBe(true)
    const [captured, ...rest] = await readOutbox(dir)
    expect(rest).toEqual([])
    expect(captured).toMatchObject({ to: email.to, subject: "Hello", html: "<p>Hello</p>", text: "Hello", from: null })
  })

  it("never writes the same key twice and returns the first id", async () => {
    const sender = createCaptureSender(dir)
    const first = await sender.send(email)
    const second = await sender.send({ ...email, subject: "Changed" })
    expect(second).toEqual(first)
    const captured = await readOutbox(dir)
    expect(captured).toHaveLength(1)
    expect(captured[0]?.subject).toBe("Hello")
  })

  it("keeps different keys apart, even when sent at once", async () => {
    const sender = createCaptureSender(dir)
    await Promise.all([
      sender.send(email),
      sender.send(email),
      sender.send({ ...email, idempotencyKey: "invoice:9f1c/reminder-1" }),
    ])
    expect(await readdir(dir)).toHaveLength(2)
  })

  it("reads an outbox that doesn't exist yet as empty", async () => {
    expect(await readOutbox(path.join(dir, "missing"))).toEqual([])
  })
})

describe("outboxFileName", () => {
  it("is safe on every file system and unique per key", () => {
    const name = outboxFileName("a/b:c d")
    expect(name).toMatch(/^[A-Za-z0-9._-]+\.json$/)
    expect(outboxFileName("a/b")).not.toBe(outboxFileName("a:b"))
  })
})
