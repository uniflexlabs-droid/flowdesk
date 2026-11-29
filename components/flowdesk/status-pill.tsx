import { Badge, type BadgeTone } from "@/components/ui/badge"

// StatusPill (mvp-plan §4.2, DESIGN.md 1.5): a record's state shown as a
// coloured pill with its human label. Each module declares one map with
// defineStatusMap, next to its domain rules, and every screen uses that map.
// The label is always rendered, so colour is never the only signal (DS-02).

export type StatusMap<S extends string> = Readonly<Record<S, { tone: BadgeTone; label: string }>>

/** Declares a module's state table; the type makes sure every state has an entry. */
export function defineStatusMap<S extends string>(map: StatusMap<S>): StatusMap<S> {
  return map
}

export function StatusPill<S extends string>({
  state,
  map,
  className,
}: {
  state: S
  map: StatusMap<S>
  className?: string
}) {
  const entry = map[state]
  if (!entry) {
    // A state outside the table is a bug; never show a bare or wrong colour.
    throw new Error(`StatusPill: no entry for state "${state}"`)
  }
  return (
    <Badge tone={entry.tone} data-state={state} className={className}>
      {entry.label}
    </Badge>
  )
}
