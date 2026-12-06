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
