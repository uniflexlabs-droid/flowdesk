// What people read about their limits: meter labels, "4 of 5 seats", banner
// sentences and trial days left (pricing §6.1, §6.3). Pure; numbers through
// Intl en-IN like the rest of the app.

import { getEntitlement, remaining, usageLevel, type Entitlements } from "./entitlements"
import type { FeatureKey } from "./feature-keys"

/** The limits the plan page shows, in this order (EN-03: counted, never stored). */
export const METER_KEYS = [
  "seats.included",
  "clients.active_limit",
  "storage.gb",
  "custom_fields.limit",
] as const satisfies readonly FeatureKey[]

export type MeterKey = (typeof METER_KEYS)[number]

type Noun = { label: string; one: string; many: string }

const NOUNS: Record<MeterKey, Noun> = {
  "seats.included": { label: "Seats", one: "seat", many: "seats" },
  "clients.active_limit": { label: "Active clients", one: "active client", many: "active clients" },
  "storage.gb": { label: "Storage", one: "GB of storage", many: "GB of storage" },
  "custom_fields.limit": { label: "Custom fields", one: "custom field", many: "custom fields" },
}

const BYTES_PER_GB = 1024 ** 3
const count = new Intl.NumberFormat("en-IN")
const gb = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 })

export function meterLabel(key: MeterKey): string {
  return NOUNS[key].label
}

function amount(key: MeterKey, value: number): string {
  return key === "storage.gb" ? gb.format(value / BYTES_PER_GB) : count.format(value)
}

function noun(key: MeterKey, n: number): string {
  return n === 1 ? NOUNS[key].one : NOUNS[key].many
}

/** "1 of 5" / "0.2 of 10 GB" / "3 · Unlimited", for a meter's value. */
export function usageText(ents: Entitlements, key: MeterKey): string {
  const e = getEntitlement(ents, key)
  const used = e.used ?? 0
  const unit = key === "storage.gb" ? " GB" : ""
  if (e.enabled && e.limit === null) return `${amount(key, used)}${unit} · Unlimited`
  const limit = e.enabled ? (e.limit ?? 0) : 0
  const limitText = key === "storage.gb" ? gb.format(limit) : count.format(limit)
  return `${amount(key, used)} of ${limitText}${unit}`
}

/**
 * The banner sentence for a limit at 80% or more (pricing §6.3), or null when
 * there is nothing to say. Says what is used, never which plan to buy.
 */
export function limitMessage(ents: Entitlements, key: MeterKey): string | null {
  const level = usageLevel(ents, key)
  if (level === "ok") return null
  const e = getEntitlement(ents, key)
  const limit = e.enabled ? (e.limit ?? 0) : 0
  const limitText = key === "storage.gb" ? gb.format(limit) : count.format(limit)
  if (level === "full") {
    if (limit === 0) return `Your plan doesn't include ${NOUNS[key].many}. Upgrade to add them.`
    if (limit === 1 && key !== "storage.gb") return `You've used your only ${NOUNS[key].one}. Upgrade to add more.`
    return `You've used all ${limitText} ${noun(key, limit)}. Upgrade to add more.`
  }
  const used = e.used ?? 0
  return `You've used ${amount(key, used)} of ${limitText} ${noun(key, limit)}.`
}

/** The LIMIT_REACHED message when an action would go over, or the generic one. */
export function limitReachedMessage(ents: Entitlements, key: FeatureKey): string | null {
  if (!(METER_KEYS as readonly string[]).includes(key)) return null
  const meter = key as MeterKey
  const left = remaining(ents, meter)
  if (left === null) return null
  const e = getEntitlement(ents, meter)
  const limit = e.enabled ? (e.limit ?? 0) : 0
  if (limit === 0) return `Your plan doesn't include ${NOUNS[meter].many}. Upgrade to add them.`
  if (limit === 1 && meter !== "storage.gb") return `You've used your only ${NOUNS[meter].one}. Upgrade to add more.`
  const limitText = meter === "storage.gb" ? gb.format(limit) : count.format(limit)
  return `You've used all ${limitText} ${noun(meter, limit)}. Upgrade to add more.`
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Whole days left in a trial, rounded up (ends in 3 hours = 1 day), never below 0. */
export function trialDaysLeft(trialEndsAt: string | Date, now: Date): number {
  const end = typeof trialEndsAt === "string" ? new Date(trialEndsAt) : trialEndsAt
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / DAY_MS))
}

export function daysLeftText(days: number): string {
  if (days === 0) return "Ends today"
  return days === 1 ? "1 day left" : `${count.format(days)} days left`
}
