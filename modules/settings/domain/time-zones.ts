// Time zone choices for Settings › Workspace (U12). The list comes from the
// runtime (Intl), so no table to keep. Some browsers still answer with old
// IANA spellings (Chrome lists "Asia/Calcutta"); the current names replace
// them so the picker shows what the database stores. Postgres accepts both.

const CURRENT_NAMES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Europe/Kiev": "Europe/Kyiv",
}

export const DEFAULT_TIME_ZONE = "Asia/Kolkata"

/**
 * Every zone the runtime knows, current spellings, sorted, always including
 * `current` and Asia/Kolkata. `zones` is for tests.
 */
export function timeZoneOptions(current: string, zones: readonly string[] = runtimeZones()): string[] {
  const names = new Set(zones.map((zone) => CURRENT_NAMES[zone] ?? zone))
  names.add(DEFAULT_TIME_ZONE)
  if (current) names.add(current)
  return [...names].sort((a, b) => a.localeCompare(b, "en"))
}

function runtimeZones(): string[] {
  try {
    return Intl.supportedValuesOf("timeZone")
  } catch {
    return []
  }
}

/** "Asia/Kolkata (UTC+05:30)"; "Europe/London (UTC+00:00)" in winter. */
export function timeZoneLabel(zone: string, at: Date): string {
  try {
    const part = new Intl.DateTimeFormat("en-GB", { timeZone: zone, timeZoneName: "longOffset" })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")?.value
    if (!part) return zone
    const offset = part === "GMT" ? "+00:00" : part.replace("GMT", "")
    return `${zone} (UTC${offset})`
  } catch {
    return zone
  }
}
