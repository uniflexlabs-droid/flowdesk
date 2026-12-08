"use client"

import { unstable_rethrow } from "next/navigation"
import { useState, useTransition } from "react"
import type { FieldValues, Path, UseFormReturn } from "react-hook-form"

import type { ActionFailure, ActionResult } from "@/lib/auth/action-result"
import { NETWORK_ERROR, mapAuthError } from "@/lib/auth/errors"

/**
 * True for Next's own control-flow errors (redirect, notFound). A server action
 * that redirects rejects its promise in the browser with one of these while the
 * router navigates (Next 16). Rethrowing it would remount the page, so callers
 * just stop.
 */
export function isNavigationError(error: unknown): boolean {
  try {
    unstable_rethrow(error)
    return false
  } catch {
    return true
  }
}

export type FormBanner = {
  message: string
  tone: "error" | "info" | "success"
  action?: "resend-confirmation"
}

/**
 * Runs a server action for a react-hook-form form and handles the shared states:
 * pending (transition), offline, field errors (focus the first one) and the
 * form banner. Actions redirect on success, so a successful call usually never
 * returns here; `onSuccess` covers actions that answer inline.
 *
 * TInput is what the fields hold; TOutput is the Zod-parsed value (trimmed,
 * lowercased) that is sent to the action, which parses it again.
 */
export function useAuthSubmit<
  TInput extends FieldValues,
  TOutput extends FieldValues,
  TOk extends object = object,
>(
  form: UseFormReturn<TInput, unknown, TOutput>,
  action: (values: TOutput) => Promise<ActionResult<TOk> | undefined | void>,
  options: { onSuccess?: (result: { ok: true } & TOk, values: TOutput) => void } = {}
) {
  const [pending, startTransition] = useTransition()
  const [banner, setBanner] = useState<FormBanner | null>(null)

  function applyFailure(result: ActionFailure) {
    const fields = Object.entries(result.fieldErrors ?? {})
    fields.forEach(([name, message], index) => {
      form.setError(name as Path<TInput>, { type: "server", message }, { shouldFocus: index === 0 })
    })
    if (result.formError) {
      setBanner({
        message: result.formError,
        tone: result.formTone ?? "error",
        action: result.formAction,
      })
    }
  }

  function run(values: TOutput) {
    setBanner(null)
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setBanner({ message: NETWORK_ERROR.message, tone: "info" })
      return
    }
    startTransition(async () => {
      try {
        const result = await action(values)
        if (!result) return
        if (result.ok) options.onSuccess?.(result, values)
        else applyFailure(result)
      } catch (error) {
        // An action that redirects rejects here with Next's redirect error while
        // the router is already navigating: not a failure, so show nothing.
        if (isNavigationError(error)) return
        // Anything else means the request itself failed (network, server crash).
        const mapped = !navigator.onLine ? NETWORK_ERROR : mapAuthError(error)
        setBanner({ message: mapped.message, tone: mapped.tone ?? "error" })
      }
    })
  }

  return {
    pending,
    banner,
    setBanner,
    /** For <form onSubmit>. Client validation first; focuses the first invalid field. */
    onSubmit: form.handleSubmit(run),
    /** Run the action with values that were validated elsewhere. */
    run,
  }
}
