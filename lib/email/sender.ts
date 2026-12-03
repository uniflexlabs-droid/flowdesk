import type { Result } from "@/lib/result"

// The EmailSender port (mvp-plan §2.12). App code never calls Resend directly
// (EM-01): it emits `email/send` through sendEmail() or, inside a job, uses
// getEmailSender(). Two adapters: lib/email/resend.ts and lib/email/capture.ts.

export type OutgoingEmail = {
  to: string
  subject: string
  html: string
  text: string
  /** Full sender, e.g. `Studio <notify@…>`. Defaults to EMAIL_FROM. */
  from?: string
  replyTo?: string
  /**
   * The same key never sends twice (EM-02). Built from record IDs and a step
   * name, never from an email address (it is logged).
   */
  idempotencyKey: string
}

export type EmailTransport = "capture" | "resend"

export type EmailSender = {
  readonly transport: EmailTransport
  send(email: OutgoingEmail, options?: { requestId?: string }): Promise<Result<{ id: string }>>
}
