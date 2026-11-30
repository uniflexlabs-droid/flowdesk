// All time-zone maths goes through here (mvp-plan §2.15). Instants are UTC
// `timestamptz`; due dates are plain `date` strings (YYYY-MM-DD). "Today" and
// "overdue" are judged in the workspace's time zone, never the server's.
//
// Time-zone fields are read through Intl.DateTimeFormat, not @date-fns/tz:
// TZDate's constructor reads the current time even when given an instant, and
// Next's prerender (cacheComponents) rejects that in any page that formats a
// timestamp (docs/specs/U03b-money-date-components.md).

export const DEFAULT_TZ = "Asia/Kolkata"

/** A calendar date with no time zone: "2026-11-12". */
export type DateString = string

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const pad2 = (n: number) => String(n).padStart(2, "0")

const wallClockFormatters = new Map<string, Intl.DateTimeFormat>()

/** The wall-clock fields of an instant in a time zone. */
function wallClock(instant: Date, tz: string) {
  let formatter = wallClockFormatters.get(tz)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
    wallClockFormatters.set(tz, formatter)
  }
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {}
  for (const part of formatter.formatToParts(instant)) parts[part.type] = part.value
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: parts.hour ?? "00",
    minute: parts.minute ?? "00",
  }
}

function parseDateString(date: DateString): { year: number; month: number; day: number } {
  const match = DATE_RE.exec(date)
  if (!match) throw new RangeError(`Not a YYYY-MM-DD date: ${date}`)
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const check = new Date(Date.UTC(year, month - 1, day))
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new RangeError(`Not a real date: ${date}`)
  }
  return { year, month, day }
}

export function isDateString(value: string): value is DateString {
  try {
    parseDateString(value)
    return true
  } catch {
    return false
  }
}

/** Today's calendar date in a time zone. */
export function todayIn(tz: string, now: Date = new Date()): DateString {
  const { year, month, day } = wallClock(now, tz)
  return `${year}-${pad2(month)}-${pad2(day)}`
}

/**
 * LB-02: overdue once today (in `tz`) is after the due date.
 * False on the due date itself, true from the next day.
 */
export function isOverdue(dueDate: DateString, tz: string, now: Date = new Date()): boolean {
  parseDateString(dueDate)
  // YYYY-MM-DD strings compare correctly as text.
  return todayIn(tz, now) > dueDate
}

export type FinancialYear = {
  /** First day, 1 April. */
  start: DateString
  /** Last day, 31 March. */
  end: DateString
  /** "2026-27" */
  label: string
  /** "26-27", for document numbers like INV/26-27/0001 */
  short: string
}

/** Indian financial year (1 April to 31 March) containing a date. */
export function financialYearOf(date: DateString): FinancialYear {
  const { year, month } = parseDateString(date)
  const startYear = month >= 4 ? year : year - 1
  const two = (n: number) => String(n % 100).padStart(2, "0")
  return {
    start: `${startYear}-04-01`,
    end: `${startYear + 1}-03-31`,
    label: `${startYear}-${two(startYear + 1)}`,
    short: `${two(startYear)}-${two(startYear + 1)}`,
  }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const

/**
 * "09 Nov 2026". A YYYY-MM-DD string is shown as that calendar date; an
 * instant needs the time zone to say which day it was.
 */
export function formatDate(date: DateString | Date, tz: string = DEFAULT_TZ): string {
  if (typeof date === "string") {
    const { year, month, day } = parseDateString(date)
    return `${pad2(day)} ${MONTHS[month - 1]} ${year}`
  }
  const { year, month, day } = wallClock(date, tz)
  return `${pad2(day)} ${MONTHS[month - 1]} ${year}`
}

/** "09 Nov 2026, 14:30" in the given time zone (24-hour, as in the prototype). */
export function formatDateTime(instant: Date, tz: string = DEFAULT_TZ): string {
  const { year, month, day, hour, minute } = wallClock(instant, tz)
  return `${pad2(day)} ${MONTHS[month - 1]} ${year}, ${hour}:${minute}`
}

/**
 * A YYYY-MM-DD date as a local-midnight Date, for date pickers. The picker
 * works in the browser's own calendar, so local fields in and local fields
 * out keep the day the same in every time zone.
 */
export function dateStringToLocalDate(date: DateString): Date {
  const { year, month, day } = parseDateString(date)
  return new Date(year, month - 1, day)
}

const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const

/**
 * "9 November 2026, Monday" for a local-midnight Date: a calendar day button's
 * accessible name. It starts with the day number the button shows, so the
 * visible text is part of the name (WCAG 2.5.3).
 */
export function formatDayLabel(date: Date): string {
  return `${date.getDate()} ${MONTHS_LONG[date.getMonth()]} ${date.getFullYear()}, ${WEEKDAYS_LONG[date.getDay()]}`
}

/** The local calendar day of a Date as YYYY-MM-DD (the inverse of dateStringToLocalDate). */
export function localDateToDateString(date: Date): DateString {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}
