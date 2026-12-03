import "server-only"

import { serverEnv } from "@/lib/env"
import { emailSend, inngest, type EmailSendData } from "@/lib/jobs/client"

import { createCaptureSender } from "./capture"
import { createResendSender } from "./resend"
import type { EmailSender, EmailTransport } from "./sender"

// The two ways app code sends email (EM-01): sendEmail() emits `email/send`,
// which the job in lib/jobs/send-email.ts renders and sends; jobs that already
// have the rendered email use getEmailSender().

export type { EmailSender, EmailTransport, OutgoingEmail } from "./sender"
export type { EmailSendData } from "@/lib/jobs/client"

/** Capture outside production, Resend in production, unless EMAIL_TRANSPORT says otherwise. */
export function resolveTransport(configured: EmailTransport | undefined, nodeEnv = process.env.NODE_ENV): EmailTransport {
  return configured ?? (nodeEnv === "production" ? "resend" : "capture")
}

export function getEmailSender(): EmailSender {
  const env = serverEnv()
  return resolveTransport(env.EMAIL_TRANSPORT) === "resend"
    ? createResendSender({ apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM })
    : createCaptureSender()
}

/**
 * Queues an app email. The event ID is the idempotency key, so Inngest drops a
 * repeat within 24 hours; the send step and both adapters also honour the key.
 */
export async function sendEmail(data: EmailSendData): Promise<void> {
  const event = emailSend.create(data, { id: data.idempotencyKey })
  await event.validate()
  await inngest.send(event)
}

/** `Studio name <address>` from the configured sender, for studio-facing email (§2.12). */
export function senderWithName(defaultFrom: string | undefined, name: string | undefined): string | undefined {
  if (!defaultFrom || !name) return defaultFrom
  const address = /<([^>]+)>/.exec(defaultFrom)?.[1] ?? defaultFrom.trim()
  const safeName = name.replace(/["<>\r\n\\]/g, "").trim()
  return safeName ? `"${safeName}" <${address}>` : defaultFrom
}
