import "server-only"

// Server-only public surface of the entitlements module (U10). U10a: reading a
// workspace's plan. U10b adds can, remaining and assertWithinLimit.

export { readWorkspacePlan, type WorkspacePlan } from "./data/subscriptions"
