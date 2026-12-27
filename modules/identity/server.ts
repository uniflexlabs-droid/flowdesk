import "server-only"

// Server-only public surface of the identity module: use cases. Browser-safe
// rules and schemas are in index.ts.

export {
  CREATE_FAILED_MESSAGE,
  createWorkspace,
  type CreateWorkspaceContext,
  type CreateWorkspaceOutput,
} from "./application/create-workspace"

export { loadLanding, type LoadLandingContext, type LoadedLanding } from "./application/load-landing"
export { setLastWorkspace } from "./application/set-last-workspace"
export { LANDING_RETRY_PATH, resolvePostAuthPath } from "./application/post-auth-path"
export {
  loadAccountMenu,
  type AccountMenu,
  type LoadAccountMenuContext,
  type MyWorkspace,
} from "./application/load-account-menu"
export { switchWorkspace, type SwitchWorkspaceContext } from "./application/switch-workspace"
export {
  SETUP_CHECKS,
  loadSetupChecklist,
  type LoadSetupChecklistContext,
  type SetupCheck,
  type SetupCheckContext,
} from "./application/load-setup-checklist"

// Team and invites (U11)
export {
  INVITE_NO_SEAT_MESSAGE,
  INVITE_UNUSABLE_MESSAGE,
  INVITE_WRONG_EMAIL_MESSAGE,
  type TeamContext,
} from "./application/team-errors"
export { INVITE_LIMITS, inviteMember, type InviteMemberOutput } from "./application/invite-member"
export { resendInvite, type ResendInviteOutput } from "./application/resend-invite"
export { cancelInvite } from "./application/cancel-invite"
export { updateMember } from "./application/update-member"
export { removeMember } from "./application/remove-member"
export { transferOwnership } from "./application/transfer-ownership"
export { loadTeam, type PendingInvite, type Team, type TeamMember } from "./application/load-team"
export { INVITE_PEEK_LIMIT, previewInvite, type InvitePreview } from "./application/preview-invite"
export {
  loadInvitePage,
  type InviteDetails,
  type InvitePage,
  type LoadInvitePageContext,
} from "./application/load-invite-page"
export { acceptInvite, type AcceptInviteContext, type AcceptInviteOutput } from "./application/accept-invite"

// Settings › Account (U12e)
export { ACCOUNT_ERRORS, type AccountContext } from "./application/account-context"
export { loadAccount, type Account } from "./application/load-account"
export { updateProfile } from "./application/update-profile"
export { createAvatarUpload, removeAvatar, saveAvatar, type AvatarUpload } from "./application/avatar"
export { changeEmail } from "./application/change-email"
export { changePassword } from "./application/change-password"
export { sendPasswordLink } from "./application/send-password-link"
export { unlinkGoogle } from "./application/unlink-google"
export { signOutOtherDevices } from "./application/sign-out-others"
export { finishGoogleLink, type GoogleLinkOutcome } from "./application/finish-google-link"
