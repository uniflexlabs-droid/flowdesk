import { financialYearOf, todayIn } from "@/lib/dates"

// Document defaults (mvp-plan U12, §3.7): number prefixes, payment terms and
// the default payment schedule. Pure. The database repeats each rule as a
// check (u12_payments_documents).

/** The seven numbering series (§3.7) and their settings columns. */
export const DOCUMENT_SERIES = [
  { key: "invoice", label: "Tax invoice", column: "invoice_prefix", defaultPrefix: "INV" },
  { key: "retainer", label: "Retainer invoice", column: "retainer_prefix", defaultPrefix: "RET" },
  { key: "creditNote", label: "Credit note", column: "credit_note_prefix", defaultPrefix: "CN" },
  { key: "receipt", label: "Payment receipt", column: "receipt_prefix", defaultPrefix: "RCT" },
  { key: "quotation", label: "Quotation", column: "quotation_prefix", defaultPrefix: "QT" },
  { key: "scope", label: "Scope of work", column: "scope_prefix", defaultPrefix: "SOW" },
  { key: "contract", label: "Contract", column: "contract_prefix", defaultPrefix: "CTR" },
] as const

export type DocumentSeries = (typeof DOCUMENT_SERIES)[number]
export type DocumentSeriesKey = DocumentSeries["key"]
export type DocumentPrefixes = Record<DocumentSeriesKey, string>

/**
 * Up to five capitals and digits: with `/YY-YY/` and a four-digit counter a
 * number stays within GST's 16 characters until number 9,999.
 */
export const PREFIX_MAX = 5
export const PREFIX_RE = /^[A-Z0-9]{1,5}$/

export const normalizePrefix = (value: string) => value.replace(/\s+/g, "").toUpperCase()

/** GST allows at most 16 characters in an invoice number. */
export const DOCUMENT_NUMBER_MAX = 16

/**
 * `INV/26-27/0001`. U22's `next_document_number` must give the same string
 * for the same prefix, year and counter (U12-AC-04).
 */
export function formatDocumentNumber(prefix: string, financialYearShort: string, sequence: number): string {
  return `${prefix}/${financialYearShort}/${String(sequence).padStart(4, "0")}`
}

/** "26-27": the financial year today falls in, in the workspace's time zone. */
export function financialYearShortIn(timeZone: string, now: Date = new Date()): string {
  return financialYearOf(todayIn(timeZone, now)).short
}

/**
 * The number the next document in a series gets today, in the workspace's
 * time zone. Until U22 keeps counters, every series starts at 1.
 */
export function nextNumberPreview(prefix: string, timeZone: string, now: Date = new Date(), sequence = 1): string {
  return formatDocumentNumber(prefix, financialYearShortIn(timeZone, now), sequence)
}

/** Series keys sharing a prefix with an earlier series, in series order. */
export function duplicatePrefixes(prefixes: DocumentPrefixes): DocumentSeriesKey[] {
  const seen = new Set<string>()
  const duplicates: DocumentSeriesKey[] = []
  for (const series of DOCUMENT_SERIES) {
    const prefix = prefixes[series.key]
    if (seen.has(prefix)) duplicates.push(series.key)
    seen.add(prefix)
  }
  return duplicates
}

// --- Payment terms ---------------------------------------------------------------

export const DEFAULT_PAYMENT_TERMS_DAYS = 15
export const PAYMENT_TERMS_MAX_DAYS = 180

// --- Payment schedule ------------------------------------------------------------

/**
 * When a default schedule item becomes due. Milestone and date triggers need
 * a project, so a scope sets them (U26).
 */
export const SCHEDULE_TRIGGERS = ["on_signing", "manual"] as const
export type ScheduleTrigger = (typeof SCHEDULE_TRIGGERS)[number]

export const SCHEDULE_TRIGGER_LABELS: Record<ScheduleTrigger, string> = {
  on_signing: "On signing",
  manual: "When you raise it",
}

export type ScheduleItem = { label: string; percentBp: number; trigger: ScheduleTrigger }

export const SCHEDULE_MAX_ITEMS = 6
export const SCHEDULE_LABEL_MAX = 60
/** 100% in basis points. */
export const SCHEDULE_TOTAL_BP = 10_000

export const DEFAULT_PAYMENT_SCHEDULE: readonly ScheduleItem[] = [
  { label: "On signing", percentBp: 5000, trigger: "on_signing" },
  { label: "Before final files", percentBp: 5000, trigger: "manual" },
]

export function scheduleTotalBp(items: readonly Pick<ScheduleItem, "percentBp">[]): number {
  return items.reduce((sum, item) => sum + item.percentBp, 0)
}

/** "50%", "33.33%". */
export function percentLabel(bp: number): string {
  return `${Number((bp / 100).toFixed(2))}%`
}

function isScheduleTrigger(value: unknown): value is ScheduleTrigger {
  return typeof value === "string" && (SCHEDULE_TRIGGERS as readonly string[]).includes(value)
}

/**
 * The stored `default_payment_schedule` (snake_case JSON) as items. Anything
 * the database check wouldn't allow gives the default, so a page always opens.
 */
export function parseStoredSchedule(value: unknown): ScheduleItem[] {
  if (!Array.isArray(value)) return [...DEFAULT_PAYMENT_SCHEDULE]
  const items: ScheduleItem[] = []
  for (const raw of value) {
    if (typeof raw !== "object" || raw === null) return [...DEFAULT_PAYMENT_SCHEDULE]
    const { label, percent_bp: percentBp, trigger } = raw as Record<string, unknown>
    if (typeof label !== "string" || typeof percentBp !== "number" || !isScheduleTrigger(trigger)) {
      return [...DEFAULT_PAYMENT_SCHEDULE]
    }
    items.push({ label, percentBp, trigger })
  }
  return items.length > 0 ? items : [...DEFAULT_PAYMENT_SCHEDULE]
}

/** Items as the database stores them. */
export function toStoredSchedule(items: readonly ScheduleItem[]) {
  return items.map((item) => ({ label: item.label, percent_bp: item.percentBp, trigger: item.trigger }))
}

// --- Text -------------------------------------------------------------------------

export const TERMS_MAX = 5000
export const INVOICE_FOOTER_MAX = 300
