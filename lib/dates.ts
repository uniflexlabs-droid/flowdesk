import { TZDate } from "@date-fns/tz"
import { format } from "date-fns"

// All time-zone maths goes through here (mvp-plan §2.15). Instants are UTC
// `timestamptz`; due dates are plain `date` strings (YYYY-MM-DD). "Today" and
// "overdue" are judged in the workspace's time zone, never the server's.

export const DEFAULT_TZ = "Asia/Kolkata"

/** A calendar date with no time zone: "2026-11-12". */
export type DateString = string

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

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
  return format(new TZDate(now, tz), "yyyy-MM-dd")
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
    return `${String(day).padStart(2, "0")} ${MONTHS[month - 1]} ${year}`
  }
  return format(new TZDate(date, tz), "dd MMM yyyy")
}

/** "09 Nov 2026, 14:30" in the given time zone (24-hour, as in the prototype). */
export function formatDateTime(instant: Date, tz: string = DEFAULT_TZ): string {
  return format(new TZDate(instant, tz), "dd MMM yyyy, HH:mm")
}
