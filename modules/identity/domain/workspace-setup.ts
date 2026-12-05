// Workspace setup rules (PG-01 §5 step 3, SU-BR-06). Pure: no Next.js, React or Supabase.

export const WORKSPACE_KINDS = ["business", "freelancer"] as const
export type WorkspaceKind = (typeof WORKSPACE_KINDS)[number]

/** Business only, optional, for segmentation analytics. It never limits seats. */
export const TEAM_SIZE_BANDS = ["2-5", "6-10", "11-20", "21-50", "50+"] as const
export type TeamSizeBand = (typeof TEAM_SIZE_BANDS)[number]

export const FULL_NAME_MAX = 80
export const WORKSPACE_NAME_MIN = 2
export const WORKSPACE_NAME_MAX = 60

/** Team size is asked only of a Business. */
export function hasTeamSize(kind: WorkspaceKind | null | undefined): boolean {
  return kind === "business"
}

/**
 * The workspace name the form suggests: a Freelancer's own name (cut to the
 * limit), nothing for a Business.
 */
export function defaultWorkspaceName(kind: WorkspaceKind | null | undefined, fullName: string): string {
  if (kind !== "freelancer") return ""
  return fullName.trim().slice(0, WORKSPACE_NAME_MAX).trim()
}
