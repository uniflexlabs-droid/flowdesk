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

// Team (U11, PG-02 §5.1). The form and the server action share these. Who may
// choose Admin is the database's call (SI-D-05); the schema only knows the values.

export const TEAM_MESSAGES = {
  nameRequired: "Enter their name",
  nameLength: "Use 80 characters or fewer",
  emailInvalid: "Enter a valid email",
  jobTitleLength: "Use 80 characters or fewer",
  accessInvalid: "Choose Member or Admin",
} as const

export const inviteRoleSchema = z.enum(["member", "admin"], { error: TEAM_MESSAGES.accessInvalid })

const jobTitle = z
  .string()
  .trim()
  .max(80, { error: TEAM_MESSAGES.jobTitleLength })
  .nullish()
  .transform((value) => (value ? value : null))

export const inviteMemberSchema = z.object({
  name: z
    .string({ error: TEAM_MESSAGES.nameRequired })
    .trim()
    .min(1, { error: TEAM_MESSAGES.nameRequired })
    .max(80, { error: TEAM_MESSAGES.nameLength }),
  email: z
    .string({ error: TEAM_MESSAGES.emailInvalid })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: TEAM_MESSAGES.emailInvalid }).max(320, { error: TEAM_MESSAGES.emailInvalid })),
  jobTitle,
  role: inviteRoleSchema.default("member"),
})

export type InviteMemberInput = z.input<typeof inviteMemberSchema>
export type InviteMember = z.output<typeof inviteMemberSchema>

/** Resend by email, or make a new link to copy (founder, 2026-12-20). */
export const resendInviteSchema = z.object({
  invitationId: z.uuid(),
  channel: z.enum(["email", "copied_link"]).default("email"),
})
export type ResendInvite = z.output<typeof resendInviteSchema>

export const invitationIdSchema = z.object({ invitationId: z.uuid() })
export type InvitationId = z.output<typeof invitationIdSchema>

export const updateMemberSchema = z.object({
  userId: z.uuid(),
  role: inviteRoleSchema,
  jobTitle,
})
export type UpdateMember = z.output<typeof updateMemberSchema>

export const memberIdSchema = z.object({ userId: z.uuid() })
export type MemberId = z.output<typeof memberIdSchema>

/** The invite link's token: base64url, as invite_member makes it. */
export const inviteTokenSchema = z.object({
  token: z.string().min(16).max(256).regex(/^[A-Za-z0-9_-]+$/),
})
export type InviteToken = z.output<typeof inviteTokenSchema>

/**
 * Join from /invite/[token]. `fullName` only when the profile has no name yet;
 * the role and workspace come from the stored invite, never from here (SI-BR-07).
 */
export const acceptInviteSchema = inviteTokenSchema.extend({
  fullName: setupFullName.optional(),
})
export type AcceptInviteInput = z.input<typeof acceptInviteSchema>
export type AcceptInvite = z.output<typeof acceptInviteSchema>
