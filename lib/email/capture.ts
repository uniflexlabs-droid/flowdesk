import "server-only"

import { createHash } from "node:crypto"
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"

import { ok } from "@/lib/result"

import type { EmailSender, OutgoingEmail } from "./sender"

// The capture adapter (mvp-plan §2.12): development and tests write each email,
// HTML and plain text, to tests/.outbox/ (git-ignored) instead of sending it.
// One file per idempotency key, created exclusively, so a key never lands twice
// (EM-02), even when two runs race. The outbox is runtime data, so the file
// calls opt out of Turbopack's output tracing (turbopackIgnore).

export const DEFAULT_OUTBOX_DIR = path.join(process.cwd(), "tests", ".outbox")

export type CapturedEmail = {
  id: string
  idempotencyKey: string
  to: string
  from: string | null
  replyTo: string | null
  subject: string
  html: string
  text: string
  sentAt: string
}

/** File name for a key: a readable prefix plus a hash, safe on every file system. */
export function outboxFileName(idempotencyKey: string): string {
  const hash = createHash("sha256").update(idempotencyKey).digest("hex").slice(0, 16)
  const prefix = idempotencyKey.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 60)
  return `${prefix}-${hash}.json`
}

export function createCaptureSender(outboxDir: string = DEFAULT_OUTBOX_DIR): EmailSender {
  return {
    transport: "capture",
    async send(email: OutgoingEmail) {
      await mkdir(/* turbopackIgnore: true */ outboxDir, { recursive: true })
      const file = path.join(outboxDir, outboxFileName(email.idempotencyKey))
      const id = `capture_${createHash("sha256").update(email.idempotencyKey).digest("hex").slice(0, 24)}`
      const captured: CapturedEmail = {
        id,
        idempotencyKey: email.idempotencyKey,
        to: email.to,
        from: email.from ?? null,
        replyTo: email.replyTo ?? null,
        subject: email.subject,
        html: email.html,
        text: email.text,
        sentAt: new Date().toISOString(),
      }
      try {
        await writeFile(/* turbopackIgnore: true */ file, JSON.stringify(captured, null, 2), { flag: "wx" })
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
        // Already captured under this key: the first send stands.
      }
      return ok({ id })
    },
  }
}

/** Every captured email in the outbox, oldest first. For tests and local checks. */
export async function readOutbox(outboxDir: string = DEFAULT_OUTBOX_DIR): Promise<CapturedEmail[]> {
  let names: string[]
  try {
    names = await readdir(/* turbopackIgnore: true */ outboxDir)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  const emails = await Promise.all(
    names
      .filter((name) => name.endsWith(".json"))
      .map(async (name) => JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ outboxDir, name), "utf8")) as CapturedEmail),
  )
  return emails.sort((a, b) => a.sentAt.localeCompare(b.sentAt))
}
