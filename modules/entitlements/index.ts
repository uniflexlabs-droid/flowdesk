// Browser-safe public surface of the entitlements module (U10): the feature
// keys and the pure rules that read a loaded list. Loading and limit checks
// are in server.ts. Code decides by feature key, never by plan (PR-BR-03).

export { FEATURE_KEYS, isFeatureKey, type FeatureKey } from "./domain/feature-keys"

export {
  WARNING_RATIO,
  can,
  fitsWithinLimit,
  getEntitlement,
  remaining,
  toEntitlements,
  usageLevel,
  usagePercent,
  type Entitlement,
  type EntitlementRow,
  type Entitlements,
  type FeatureKind,
  type FeatureUnit,
  type UsageLevel,
} from "./domain/entitlements"

export {
  METER_KEYS,
  daysLeftText,
  limitMessage,
  limitReachedMessage,
  meterLabel,
  trialDaysLeft,
  usageText,
  type MeterKey,
} from "./domain/usage"
