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

export { SAVE_FAILED_MESSAGE, applyServerErrors } from "@/components/flowdesk/form-errors"

export type DataActions = {
  /** Resolves with where to go next: another workspace, or onboarding. */
  deleteWorkspace: (input: unknown) => Promise<Result<{ path: string }>>
}
