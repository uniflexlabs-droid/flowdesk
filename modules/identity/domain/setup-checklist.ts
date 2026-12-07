// The dashboard's setup checklist (mvp-plan U09): one registry, and each later
// unit adds its own item. An item is done when its data exists; nothing is
// stored as "checked". Like NAV_ITEMS, every item is listed now with the unit
// that builds it, and stays hidden until that unit ships the page and the done
// check (docs/specs/U09b-dashboard-checklist.md, decision 1).

import type { WorkspaceRole } from "./landing"
import type { StaffRole } from "./navigation"
import type { WorkspaceKind } from "./workspace-setup"

export type SetupItemId =
  | "business-details"
  | "payment-details"
  | "first-client"
  | "first-service"
  | "first-quotation"
  | "invite-team"

export type SetupItem = {
  id: SetupItemId
  label: string
  /** One line: what the step gives the studio. */
  description: string
  /** Path under /w/<handle>, starting with a slash. */
  href: `/${string}`
  roles: readonly StaffRole[]
  /** Only these workspace kinds see the item; all when absent. */
  kinds?: readonly WorkspaceKind[]
  /** The unit that builds the page and the done check. */
  unit: string
  /** False until that unit ships them; hidden until then. */
  available: boolean
}

// Setup is workspace settings and sales work: Owner and Admin only (§3.5, ST-01).
const MANAGERS = ["owner", "admin"] as const satisfies readonly StaffRole[]

export const SETUP_ITEMS: readonly SetupItem[] = [
  {
    id: "business-details",
    label: "Add business details",
    description: "Your legal name, address and GSTIN go on every invoice.",
    href: "/settings/business",
    roles: MANAGERS,
    unit: "U12",
    available: false,
  },
  {
    id: "payment-details",
    label: "Add payment details",
    description: "Your UPI ID and bank account, so clients know how to pay.",
    href: "/settings/payments",
    roles: MANAGERS,
    unit: "U12",
    available: false,
  },
  {
    id: "first-client",
    label: "Add your first client",
    description: "Clients hold the contacts, projects and invoices for each account.",
    href: "/clients",
    roles: MANAGERS,
    unit: "U13",
    available: false,
  },
  {
    id: "first-service",
    label: "Add your first service",
    description: "Services you sell, with prices, ready to drop into quotations.",
    href: "/catalog",
    roles: MANAGERS,
    unit: "U21",
    available: false,
  },
  {
    id: "first-quotation",
    label: "Send your first quotation",
    description: "Price the work and send it for the client to accept.",
    href: "/quotes",
    roles: MANAGERS,
    unit: "U23",
    available: false,
  },
  {
    id: "invite-team",
    label: "Invite your team",
    description: "Bring in the people who work on your projects.",
    href: "/settings/team",
    roles: MANAGERS,
    kinds: ["business"],
    unit: "U11",
    available: false,
  },
]

export type VisibleSetupInput = {
  role: WorkspaceRole
  kind: WorkspaceKind
  /** Whether the item's page and done check exist. Defaults to the item's own flag. */
  isAvailable?: (item: SetupItem) => boolean
  items?: readonly SetupItem[]
}

/** The items this person sees in this workspace, in registry order. */
export function visibleSetupItems({
  role,
  kind,
  isAvailable = (item) => item.available,
  items = SETUP_ITEMS,
}: VisibleSetupInput): SetupItem[] {
  if (role === "client") return []
  return items.filter(
    (item) => item.roles.includes(role) && (!item.kinds || item.kinds.includes(kind)) && isAvailable(item),
  )
}

export type SetupChecklistItem = SetupItem & { done: boolean }

export type SetupChecklist = {
  items: SetupChecklistItem[]
  doneCount: number
  total: number
  /** Every visible item is done; the dashboard stops showing the checklist. */
  complete: boolean
}

/** The checklist from the visible items and the IDs whose data exists. */
export function setupChecklist(items: readonly SetupItem[], done: ReadonlySet<SetupItemId>): SetupChecklist {
  const withDone = items.map((item) => ({ ...item, done: done.has(item.id) }))
  const doneCount = withDone.filter((item) => item.done).length
  return { items: withDone, doneCount, total: withDone.length, complete: doneCount === withDone.length }
}

/** Whether the dashboard shows the checklist card: something to show, not all done. */
export function showSetupChecklist(checklist: SetupChecklist): boolean {
  return checklist.total > 0 && !checklist.complete
}
