import type { FieldValues, Path, UseFormReturn } from "react-hook-form"

import type { Result } from "@/lib/result"

// Server answers on react-hook-form forms (Settings, U12). Moved from
// modules/settings in U12e so Account (modules/identity) uses the same.

export const SAVE_FAILED_MESSAGE = "We couldn't save your changes. Check your connection and try again."

/**
 * Puts a failed action's field errors on their fields (the first one focused)
 * and returns the message for the form alert when no field took it.
 */
export function applyServerErrors<T extends FieldValues>(
  form: UseFormReturn<T>,
  result: Extract<Result<unknown>, { ok: false }>,
  fields: readonly Path<T>[],
): string | null {
  const { message, fieldErrors } = result.error
  const known = Object.entries(fieldErrors ?? {}).filter(([name]) => (fields as readonly string[]).includes(name))
  known.forEach(([name, messages], index) => {
    form.setError(name as Path<T>, { type: "server", message: messages[0] }, { shouldFocus: index === 0 })
  })
  return known.length > 0 ? null : message
}
