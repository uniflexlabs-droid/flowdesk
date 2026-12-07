// The dashboard greeting (mvp-plan U09): "Good morning, Asha" by the hour in
// the workspace's time zone, and the date line "Monday, 7 December". Pure: the
// caller passes the instant and the zone (Asia/Kolkata until U12 makes it a
// workspace setting; docs/specs/U09b-dashboard-checklist.md, decision 2).

const formatters = new Map<string, Intl.DateTimeFormat>()

function partsIn(instant: Date, tz: string) {
  let formatter = formatters.get(tz)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      hourCycle: "h23",
    })
    formatters.set(tz, formatter)
  }
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {}
  for (const part of formatter.formatToParts(instant)) parts[part.type] = part.value
  return parts
}

/** The first word of a full name, or null when there is none. */
export function firstName(fullName: string | null | undefined): string | null {
  const first = fullName?.trim().split(/\s+/)[0]
  return first ? first : null
}

export type Greeting = { title: string; dateLine: string }

export function greeting({ fullName, now, tz }: { fullName: string | null; now: Date; tz: string }): Greeting {
  const parts = partsIn(now, tz)
  const hour = Number(parts.hour)
  const salutation = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
  const name = firstName(fullName)
  return {
    title: name ? `${salutation}, ${name}` : salutation,
    dateLine: `${parts.weekday}, ${parts.day} ${parts.month}`,
  }
}
