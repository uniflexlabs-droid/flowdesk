import "server-only"

import { Resend } from "resend"

import { logger } from "@/lib/logger"
import { err, ok } from "@/lib/result"

import type { EmailSender, OutgoingEmail } from "./sender"

// The Resend adapter (preview and production, mvp-plan §2.12). The only file
// that imports `resend` (EM-01, enforced in eslint.config.mjs). Resend keeps an
// idempotency key for 24 hours, so a retried step can't send twice (EM-02).

type ResendLike = Pick<Resend, "emails">

export function createResendSender(
  config: { apiKey: string | undefined; from: string | undefined },
  client?: ResendLike,
): EmailSender {
  return {
    transport: "resend",
    async send(email: OutgoingEmail, options?: { requestId?: string }) {
      const requestId = options?.requestId ?? ""
      const from = email.from ?? config.from
      if (!config.apiKey || !from) {
        logger.error("email.resend_not_configured", {
          requestId,
          missing: [!config.apiKey && "RESEND_API_KEY", !from && "EMAIL_FROM"].filter(Boolean),
        })
        return err("EXTERNAL", requestId)
      }
      const resend = client ?? new Resend(config.apiKey)
      const { data, error } = await resend.emails.send(
        {
          from,
          to: email.to,
          subject: email.subject,
          html: email.html,
          text: email.text,
          ...(email.replyTo ? { replyTo: email.replyTo } : {}),
        },
        { idempotencyKey: email.idempotencyKey },
      )
      if (error || !data) {
        logger.error("email.resend_failed", {
          requestId,
          idempotencyKey: email.idempotencyKey,
          resendError: error?.name ?? "no_data",
        })
        return err("EXTERNAL", requestId)
      }
      return ok({ id: data.id })
    },
  }
}
