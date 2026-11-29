import type { ZodError } from "zod"

import type { MappedAuthError } from "@/lib/auth/errors"
import { fieldErrorsFrom } from "@/lib/auth/schemas"

// Typed result of every auth server action. Expected failures are returned,
// never thrown; actions redirect only on success.

export type ActionFailure = {
  ok: false
  formError?: string
  /** Banner tone; defaults to error. */
  formTone?: "error" | "info"
  /** Extra control the banner should offer. */
  formAction?: "resend-confirmation"
  fieldErrors?: Record<string, string>
}

export type ActionResult<T extends object = object> = ({ ok: true } & T) | ActionFailure

export function fromMapped(mapped: MappedAuthError): ActionFailure {
  if (mapped.target === "form") {
    return {
      ok: false,
      formError: mapped.message,
      formTone: mapped.tone,
      formAction: mapped.action,
    }
  }
  return { ok: false, fieldErrors: { [mapped.target]: mapped.message } }
}

export function fromZod(error: ZodError): ActionFailure {
  return { ok: false, fieldErrors: fieldErrorsFrom(error) }
}
