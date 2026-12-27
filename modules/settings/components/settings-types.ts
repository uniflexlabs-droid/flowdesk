import type { FieldValues, Path, UseFormReturn } from "react-hook-form"

import type { Result } from "@/lib/result"

// The server actions the Settings pages hand to
// their forms, already bound to the workspace's handle. Inputs are `unknown`
// to the server: each action parses them again (rule 12).

/** What createLogoUpload returns (application/branding.ts). */
export type LogoUpload = { path: string; token: string; signedUrl: string }

export type WorkspaceActions = {
  updateWorkspace: (input: unknown) => Promise<Result<void>>
  changeHandle: (input: unknown) => Promise<Result<{ handle: string }>>
  createLogoUpload: (input: unknown) => Promise<Result<LogoUpload>>
  saveLogo: (input: unknown) => Promise<Result<void>>
  removeLogo: () => Promise<Result<void>>
  updateBrandColor: (input: unknown) => Promise<Result<void>>
  convertToBusiness: () => Promise<Result<{ trialMoved: boolean }>>
}

export type BusinessActions = {
  updateBusiness: (input: unknown) => Promise<Result<void>>
}

export type PaymentsActions = {
  updatePaymentDetails: (input: unknown) => Promise<Result<void>>
}

export type DocumentsActions = {
  updateDocumentDefaults: (input: unknown) => Promise<Result<void>>
}

export type PortalActions = {
  updatePortalDefaults: (input: unknown) => Promise<Result<void>>
}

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

export type DataActions = {
  /** Resolves with where to go next: another workspace, or onboarding. */
  deleteWorkspace: (input: unknown) => Promise<Result<{ path: string }>>
}
