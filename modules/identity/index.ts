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
  SETUP_MESSAGES,
  setupFullName,
  workspaceKindSchema,
  workspaceSetupSchema,
  type WorkspaceSetup,
  type WorkspaceSetupInput,
} from "./schemas"
