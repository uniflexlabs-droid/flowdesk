import { eventType, Inngest } from "inngest"
import { z } from "zod"

import { EMAIL_TEMPLATES } from "@/emails"

// The Inngest client and the typed events (mvp-plan §2.11). Use cases emit
// events after the database commit; jobs react. Outside production the client
// talks to the local dev server that `pnpm dev` starts, and needs no keys.
// In production (previews included) it reads INNGEST_EVENT_KEY and
// INNGEST_SIGNING_KEY from the environment. INNGEST_DEV=1 points a production
// build at the local dev server: only the end-to-end test server sets it
// (playwright.config.ts), never a deployment.

export const inngest = new Inngest({
  id: "flowdesk",
  isDev: process.env.NODE_ENV !== "production" || process.env.INNGEST_DEV === "1",
})

export const emailSendData = z.object({
  template: z.enum(EMAIL_TEMPLATES),
  props: z.record(z.string(), z.unknown()),
  to: z.email(),
  replyTo: z.email().optional(),
  /** The studio's name, shown as the sender name (§2.12). */
  fromName: z.string().trim().min(1).max(80).optional(),
  /** Record IDs plus a step name, never an address. One key sends once (EM-02). */
  idempotencyKey: z
    .string()
    .min(8)
    .max(200)
    .regex(/^[^@\s]+$/, "No email addresses or spaces in idempotency keys"),
})

export type EmailSendData = z.infer<typeof emailSendData>

export const emailSend = eventType("email/send", { schema: emailSendData })
