// Browser-safe public surface of the identity module: domain rules, schemas and
// types. Use cases are in server.ts. Other code imports only these two files.

export {
  NO_WORKSPACE_PATH,
  ONBOARDING_PATH,
  resolveLanding,
  workspaceLandingPath,
  type Landing,
  type LandingInput,
  type LandingMembership,
  type WorkspaceRole,
} from "./domain/landing"

export {
  FULL_NAME_MAX,
  TEAM_SIZE_BANDS,
  WORKSPACE_KINDS,
  WORKSPACE_NAME_MAX,
  WORKSPACE_NAME_MIN,
  defaultWorkspaceName,
  hasTeamSize,
  type TeamSizeBand,
  type WorkspaceKind,
} from "./domain/workspace-setup"

export {
  NAV_ITEMS,
  navItemForPath,
  roleLabel,
  visibleNavigation,
  type NavFeature,
  type NavGroup,
  type NavGroupId,
  type NavIcon,
  type NavItem,
  type NavigationInput,
  type StaffRole,
} from "./domain/navigation"

export {
  SETUP_ITEMS,
  setupChecklist,
  showSetupChecklist,
  visibleSetupItems,
  type SetupChecklist,
  type SetupChecklistItem,
  type SetupItem,
  type SetupItemId,
  type VisibleSetupInput,
} from "./domain/setup-checklist"

export { firstName, greeting, type Greeting } from "./domain/greeting"

export {
  acceptLabel,
  inviteAccessLabel,
  invitePath,
  inviteScreen,
  inviteTokenFromPath,
  type InviteScreen,
  type InviteScreenPreview,
  type InviteScreenSession,
} from "./domain/invite-screen"

export {
  INVITE_VALID_DAYS,
  canManageInvite,
  canManageMember,
  daysSince,
  invitableRoles,
  inviteState,
  maskEmail,
  type InviteRole,
  type InviteState,
  type InviteStatus,
  type MemberAction,
  type TeamRole,
} from "./domain/invitations"

export {
  SETUP_MESSAGES,
  TEAM_MESSAGES,
  acceptInviteSchema,
  type AcceptInvite,
  type AcceptInviteInput,
  invitationIdSchema,
  inviteMemberSchema,
  inviteRoleSchema,
  inviteTokenSchema,
  memberIdSchema,
  resendInviteSchema,
  updateMemberSchema,
  type InvitationId,
  type InviteMember,
  type InviteMemberInput,
  type InviteToken,
  type MemberId,
  type ResendInvite,
  type UpdateMember,
  setupFullName,
  switchWorkspaceSchema,
  type SwitchWorkspace,
  workspaceKindSchema,
  workspaceSetupSchema,
  type WorkspaceSetup,
  type WorkspaceSetupInput,
} from "./schemas"

export {
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  googleEmailMatches,
  initials,
  isOwnAvatarPath,
  signInMethodsFrom,
  type AvatarType,
  type SignInMethods,
} from "./domain/account"

export {
  ACCOUNT_MESSAGES,
  avatarUploadSchema,
  changeEmailSchema,
  changePasswordSchema,
  profileSchema,
  saveAvatarSchema,
  type AvatarUploadInput,
  type ChangeEmail,
  type ChangeEmailInput,
  type ChangePassword,
  type ChangePasswordInput,
  type Profile,
  type ProfileInput,
  type SaveAvatarInput,
} from "./schemas"
