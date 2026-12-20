// Every feature key in the catalogue (pricing §4, seeded by the U10a migration
// in private.features). A typed list so a misspelt key fails to compile; the
// database test tests/rls/entitlement.test.ts proves it matches the catalogue
// both ways. Adding a feature is a migration plus a line here.

export const FEATURE_KEYS = [
  "ai.credits",
  "approvals",
  "audit_log",
  "branding.portal",
  "branding.remove",
  "calendar",
  "catalog",
  "chat",
  "chat.team",
  "clients.active_limit",
  "custom_fields.limit",
  "deals",
  "docs",
  "forms.limit",
  "integrations.google",
  "integrations.razorpay",
  "integrations.slack",
  "integrations.tally",
  "invoices",
  "invoices.recurring",
  "invoices.reminders",
  "leads",
  "marketplace",
  "marketplace.fee_rate",
  "notify.email",
  "notify.whatsapp",
  "portal",
  "portfolio",
  "price_cards",
  "quotes",
  "roles.admin",
  "scopes",
  "seats.included",
  "storage.gb",
  "support.priority",
  "tasks",
  "workload",
] as const

export type FeatureKey = (typeof FEATURE_KEYS)[number]

const KNOWN = new Set<string>(FEATURE_KEYS)

export function isFeatureKey(value: string): value is FeatureKey {
  return KNOWN.has(value)
}
