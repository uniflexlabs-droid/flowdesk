// Working hours (mvp-plan U12; task time counts them, A-04, U19). Pure.
// Days are ISO weekdays, 1 = Monday … 7 = Sunday, like the database column.

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const
export type Weekday = (typeof WEEKDAYS)[number]

const SHORT_NAMES: Record<Weekday, string> = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun" }

export function weekdayShortName(day: Weekday): string {
  return SHORT_NAMES[day]
}

export type WorkingHours = {
  days: Weekday[]
  /** "HH:MM", 24-hour. */
  startsAt: string
  endsAt: string
}

/** Mon–Sat, 10:00–19:00 (U12). The database has the same defaults. */
export const DEFAULT_WORKING_HOURS: WorkingHours = { days: [1, 2, 3, 4, 5, 6], startsAt: "10:00", endsAt: "19:00" }

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

/** Sorted, without repeats. */
export function normalizeWorkingDays(days: readonly number[]): Weekday[] {
  return [...new Set(days)].filter((day): day is Weekday => (WEEKDAYS as readonly number[]).includes(day)).sort((a, b) => a - b)
}

/** Postgres returns `time` as "10:00:00"; forms use "10:00". */
export function toHourMinute(value: string): string {
  return value.slice(0, 5)
}

/** "HH:MM" strings compare correctly as text. */
export function startsBeforeEnds(startsAt: string, endsAt: string): boolean {
  return startsAt < endsAt
}

/**
 * "Mon–Sat, 10:00–19:00". Consecutive days collapse to a range; others are
 * listed: "Mon, Wed, Fri, 09:00–17:00".
 */
export function formatWorkingHours({ days, startsAt, endsAt }: WorkingHours): string {
  const sorted = normalizeWorkingDays(days)
  const runs: Weekday[][] = []
  for (const day of sorted) {
    const run = runs[runs.length - 1]
    if (run && run[run.length - 1] === day - 1) run.push(day)
    else runs.push([day])
  }
  const dayText = runs
    .flatMap((run) => {
      const first = run[0]
      const last = run[run.length - 1]
      if (first === undefined || last === undefined) return []
      if (run.length >= 3) return [`${weekdayShortName(first)}–${weekdayShortName(last)}`]
      return run.map(weekdayShortName)
    })
    .join(", ")
  return `${dayText}, ${toHourMinute(startsAt)}–${toHourMinute(endsAt)}`
}
