import "server-only"

// Server-only public surface of the entitlements module (U10): loading a
// workspace's entitlements and plan, and the limit check use cases call.

export { readWorkspacePlan, type WorkspacePlan } from "./data/subscriptions"
export { loadEntitlements, loadWorkspacePlan } from "./application/load-entitlements"
export { assertWithinLimit, limitReachedFromDb, LIMIT_SQLSTATE } from "./application/assert-within-limit"
