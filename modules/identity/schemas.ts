import { z } from "zod"

import {
  FULL_NAME_MAX,
  TEAM_SIZE_BANDS,
  WORKSPACE_KINDS,
  WORKSPACE_NAME_MAX,
  WORKSPACE_NAME_MIN,
} from "./domain/workspace-setup"

// Workspace setup on /onboarding (PG-01 §5 step 3). The same schema drives the
// form and the server action (mvp-plan §2.8). Unknown keys (role, workspaceId,
// userId) are dropped, so they can never reach the database (SU-AC-10).

export const SETUP_MESSAGES = {
  nameRequired: "Enter your name",
  nameLength: `Use ${FULL_NAME_MAX} characters or fewer`,
  kindRequired: "Choose Business or Freelancer",
  workspaceNameRequired: "Enter a name for your workspace",
  workspaceNameLength: `Use ${WORKSPACE_NAME_MIN} to ${WORKSPACE_NAME_MAX} characters`,
  teamSizeInvalid: "Choose one of the team sizes",
  teamSizeBusinessOnly: "Team size is only for Business workspaces",
} as const

export const setupFullName = z
  .string({ error: SETUP_MESSAGES.nameRequired })
  .trim()
  .min(1, { error: SETUP_MESSAGES.nameRequired })
  .max(FULL_NAME_MAX, { error: SETUP_MESSAGES.nameLength })

export const workspaceKindSchema = z.enum(WORKSPACE_KINDS, { error: SETUP_MESSAGES.kindRequired })

export const setupWorkspaceName = z
  .string({ error: SETUP_MESSAGES.workspaceNameRequired })
  .trim()
  .min(1, { error: SETUP_MESSAGES.workspaceNameRequired })
  .min(WORKSPACE_NAME_MIN, { error: SETUP_MESSAGES.workspaceNameLength })
  .max(WORKSPACE_NAME_MAX, { error: SETUP_MESSAGES.workspaceNameLength })

export const teamSizeBandSchema = z.enum(TEAM_SIZE_BANDS, { error: SETUP_MESSAGES.teamSizeInvalid })

export const workspaceSetupSchema = z
  .object({
    fullName: setupFullName,
    // Nullable so the form can start with no type chosen; null is refused.
    kind: workspaceKindSchema.nullable().refine((value) => value !== null, {
      error: SETUP_MESSAGES.kindRequired,
    }),
    workspaceName: setupWorkspaceName,
    teamSizeBand: teamSizeBandSchema.nullish(),
  })
  .refine((data) => data.teamSizeBand == null || data.kind === "business", {
    error: SETUP_MESSAGES.teamSizeBusinessOnly,
    path: ["teamSizeBand"],
  })
  .transform(({ fullName, kind, workspaceName, teamSizeBand }) => ({
    fullName,
    kind: kind as NonNullable<typeof kind>,
    workspaceName,
    teamSizeBand: teamSizeBand ?? null,
  }))

export type WorkspaceSetupInput = z.input<typeof workspaceSetupSchema>
export type WorkspaceSetup = z.output<typeof workspaceSetupSchema>

/** The account menu's switch (PG-02 §6): only a handle; the role comes from the database. */
export const switchWorkspaceSchema = z.object({
  handle: z.string().trim().toLowerCase().min(3).max(40),
})

export type SwitchWorkspace = z.infer<typeof switchWorkspaceSchema>
