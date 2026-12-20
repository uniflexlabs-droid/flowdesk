// Reading a workspace's entitlements (U10, PR-BR-01). The effective value of
// each feature (plan + add-ons + overrides) is computed once, in SQL
// (private.effective_entitlements, PR-BR-02); these functions only read the
// list that workspace_entitlements returns and compare. Pure, so the server and
// the browser give the same answer from the same list.

import { isFeatureKey, type FeatureKey } from "./feature-keys"

export type FeatureKind = "flag" | "limit"
/** `gb` limits are counted in bytes; `bp` is a rate, not a usage limit. */
export type FeatureUnit = "count" | "gb" | "bp"

export type Entitlement = {
  key: FeatureKey
  kind: FeatureKind
  unit: FeatureUnit | null
  enabled: boolean
  /** For limits: the effective limit in the feature's unit; null = unlimited. */
  limit: number | null
  /** For limits: live usage (bytes for `gb`); null for flags. */
  used: number | null
}

/** Every feature of one workspace, by key. Plain data, safe to pass to the browser. */
export type Entitlements = Readonly<Partial<Record<FeatureKey, Entitlement>>>

export type EntitlementRow = {
  key: string
  kind: string
  unit: string | null
  enabled: boolean
  limit_value: number | null
  used: number | null
}

export type UsageLevel = "ok" | "warning" | "full"

const BYTES_PER_GB = 1024 ** 3
/** Pricing §6.3: an in-app notice at 80% and 100% of every limit. */
export const WARNING_RATIO = 0.8

const UNITS = new Set<string>(["count", "gb", "bp"])

/**
 * Builds the map from workspace_entitlements rows. A key the code doesn't know
 * yet (added to the catalogue before this list) is skipped, never guessed at.
 */
export function toEntitlements(rows: readonly EntitlementRow[]): Entitlements {
  const map: Partial<Record<FeatureKey, Entitlement>> = {}
  for (const row of rows) {
    if (!isFeatureKey(row.key)) continue
    map[row.key] = {
      key: row.key,
      kind: row.kind === "limit" ? "limit" : "flag",
      unit: row.unit && UNITS.has(row.unit) ? (row.unit as FeatureUnit) : null,
      enabled: row.enabled,
      limit: row.limit_value ?? null,
      used: row.used ?? null,
    }
  }
  return map
}

function entry(ents: Entitlements, key: FeatureKey): Entitlement {
  const found = ents[key]
  // Every catalogue key comes back for every workspace, so a missing one is a bug.
  if (!found) throw new Error(`Entitlement "${key}" was not loaded`)
  return found
}

/** The limit in the same unit as `used` (bytes for `gb`); null = unlimited. */
function capacity(e: Entitlement): number | null {
  if (!e.enabled) return 0
  if (e.limit === null) return null
  return e.unit === "gb" ? e.limit * BYTES_PER_GB : e.limit
}

/** Whether the feature is on. For a limit: on, and not limited to zero. */
export function can(ents: Entitlements, key: FeatureKey): boolean {
  const e = entry(ents, key)
  if (e.kind === "flag") return e.enabled
  return capacity(e) !== 0
}

/** How much of a limit is left, in the unit of `used` (bytes for `gb`); null = unlimited. Never below 0. */
export function remaining(ents: Entitlements, key: FeatureKey): number | null {
  const e = entry(ents, key)
  if (e.kind !== "limit") throw new Error(`"${key}" is not a limit`)
  const cap = capacity(e)
  if (cap === null) return null
  return Math.max(0, cap - (e.used ?? 0))
}

/** Whether `adding` more fits under the limit. */
export function fitsWithinLimit(ents: Entitlements, key: FeatureKey, adding = 1): boolean {
  const left = remaining(ents, key)
  return left === null || adding <= left
}

/** ok, warning (80% or more used) or full (100% or more), for banners and meters. */
export function usageLevel(ents: Entitlements, key: FeatureKey): UsageLevel {
  const e = entry(ents, key)
  if (e.kind !== "limit") throw new Error(`"${key}" is not a limit`)
  const cap = capacity(e)
  if (cap === null) return "ok"
  const used = e.used ?? 0
  if (cap === 0 || used >= cap) return "full"
  return used / cap >= WARNING_RATIO ? "warning" : "ok"
}

/** Share of the limit used, 0–100, for a meter; null when unlimited. */
export function usagePercent(ents: Entitlements, key: FeatureKey): number | null {
  const e = entry(ents, key)
  const cap = capacity(e)
  if (cap === null) return null
  if (cap === 0) return 100
  return Math.min(100, Math.round(((e.used ?? 0) / cap) * 100))
}

export function getEntitlement(ents: Entitlements, key: FeatureKey): Entitlement {
  return entry(ents, key)
}
