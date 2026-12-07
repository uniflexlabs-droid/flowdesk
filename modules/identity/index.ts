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
  SETUP_MESSAGES,
  setupFullName,
  switchWorkspaceSchema,
  type SwitchWorkspace,
  workspaceKindSchema,
  workspaceSetupSchema,
  type WorkspaceSetup,
  type WorkspaceSetupInput,
} from "./schemas"
