import "server-only"

import * as Sentry from "@sentry/nextjs"
import { NonRetriableError } from "inngest"

import { renderEmail } from "@/emails"
import { getEmailSender, senderWithName } from "@/lib/email"
import { serverEnv } from "@/lib/env"
import { logger } from "@/lib/logger"

import { emailSend, inngest, type EmailSendData } from "./client"

// `email/send` (U05, mvp-plan §2.11–§2.12). Renders the template, then sends
// through the EmailSender port. One idempotency key sends once (EM-02), at three
// levels: the event ID (sendEmail), the function's `idempotency` expression, and
// the key passed to the adapter, which covers a retried send step.

export const SEND_EMAIL_RETRIES = 4

export const sendEmailJob = inngest.createFunction(
  {
    id: "email-send",
    triggers: [emailSend],
    idempotency: "event.data.idempotencyKey",
    retries: SEND_EMAIL_RETRIES,
    onFailure: async ({ error, event }) => {
      reportEmailFailure(error, event.data.event.data as EmailSendData)
    },
  },
  async ({ event, step, runId }) => {
    const data = event.data
    const rendered = await step.run("render", async () => {
      try {
        return await renderEmail(data.template, data.props)
      } catch (error) {
        // Bad props never get better on retry.
        throw new NonRetriableError(`Template ${data.template} could not render`, { cause: error })
      }
    })

    return step.run("send", async () => {
      const result = await getEmailSender().send(
        {
          to: data.to,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          from: senderWithName(serverEnv().EMAIL_FROM, data.fromName),
          ...(data.replyTo ? { replyTo: data.replyTo } : {}),
          idempotencyKey: data.idempotencyKey,
        },
        { requestId: runId },
      )
      // Thrown, so Inngest retries with backoff; after the last retry onFailure reports it.
      if (!result.ok) throw new Error(`Email send failed: ${result.error.code}`)
      return { id: result.data.id }
    })
  },
)

/** After the last retry: Sentry and a log line, with the key and template, never the address. */
export function reportEmailFailure(error: unknown, data: Pick<EmailSendData, "template" | "idempotencyKey">): void {
  logger.error("email.send_failed", {
    template: data.template,
    idempotencyKey: data.idempotencyKey,
    errorMessage: error instanceof Error ? error.message : String(error),
  })
  Sentry.captureException(error, {
    tags: { job: "email-send", template: data.template },
    extra: { idempotencyKey: data.idempotencyKey },
  })
}
