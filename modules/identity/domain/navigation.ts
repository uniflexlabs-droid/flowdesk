// The studio sidebar (mvp-plan §4.4), as one config. Each item says which roles
// see it (§3.5) and, when a plan can switch it off, its feature key (pricing §4).
// Pure: the shell renders what visibleNavigation returns; the pages still check
// access on every request (SH-01), so hiding an item is never the only guard.

import type { WorkspaceRole } from "./landing"

export type StaffRole = Exclude<WorkspaceRole, "client">

/** Feature keys that gate a sidebar item (pricing §4). U10 answers them. */
export type NavFeature =
  | "leads"
  | "catalog"
  | "price_cards"
  | "quotes"
  | "scopes"
  | "tasks"
  | "invoices"
  | "docs"

/** Lucide icon names; the shell maps them to components. */
export type NavIcon =
  | "dashboard"
  | "my-work"
  | "clients"
  | "leads"
  | "catalog"
  | "price-cards"
  | "quotes"
  | "contracts"
  | "scopes"
  | "projects"
  | "tasks"
  | "invoices"
  | "payments"
  | "expenses"
  | "docs"
  | "settings"

export type NavGroupId = "main" | "crm" | "sales" | "work" | "money" | "docs" | "footer"

export type NavItem = {
  id: string
  label: string
  /** Path under /w/<handle>, starting with a slash. */
  href: `/${string}`
  icon: NavIcon
  group: NavGroupId
  roles: readonly StaffRole[]
  feature?: NavFeature
  /** The unit that builds the page. */
  unit: string
  /** False until that unit ships the page; hidden until then (U09a decision 1). */
  available: boolean
}

export type NavGroup = { id: NavGroupId; label: string | null; items: NavItem[] }

const GROUP_LABELS: Record<NavGroupId, string | null> = {
  main: null,
  crm: "CRM",
  sales: "Sales",
  work: "Work",
  money: "Money",
  docs: null,
  footer: null,
}

const GROUP_ORDER: readonly NavGroupId[] = ["main", "crm", "sales", "work", "money", "docs", "footer"]

const MANAGERS = ["owner", "admin"] as const satisfies readonly StaffRole[]
const STAFF = ["owner", "admin", "member"] as const satisfies readonly StaffRole[]

export const NAV_ITEMS: readonly NavItem[] = [
  // Members land on the dashboard until U18 builds My work (SH-02); U18 takes
  // "member" off this item.
  { id: "dashboard", label: "Dashboard", href: "/dashboard", icon: "dashboard", group: "main", roles: STAFF, unit: "U09", available: true },
  { id: "my-work", label: "My work", href: "/my-work", icon: "my-work", group: "main", roles: STAFF, unit: "U18", available: false },
  // Members see their projects' clients, read only (A-15).
  { id: "clients", label: "Clients", href: "/clients", icon: "clients", group: "crm", roles: STAFF, unit: "U13", available: false },
  { id: "leads", label: "Leads", href: "/leads", icon: "leads", group: "crm", roles: MANAGERS, feature: "leads", unit: "U15", available: false },
  { id: "catalog", label: "Catalog", href: "/catalog", icon: "catalog", group: "sales", roles: MANAGERS, feature: "catalog", unit: "U21", available: false },
  { id: "price-cards", label: "Price cards", href: "/price-cards", icon: "price-cards", group: "sales", roles: MANAGERS, feature: "price_cards", unit: "U25", available: false },
  { id: "quotes", label: "Quotations", href: "/quotes", icon: "quotes", group: "sales", roles: MANAGERS, feature: "quotes", unit: "U23", available: false },
  { id: "contracts", label: "Contracts", href: "/contracts", icon: "contracts", group: "sales", roles: MANAGERS, feature: "scopes", unit: "U24", available: false },
  { id: "scopes", label: "Scopes of work", href: "/scopes", icon: "scopes", group: "sales", roles: MANAGERS, feature: "scopes", unit: "U26", available: false },
  { id: "projects", label: "Projects", href: "/projects", icon: "projects", group: "work", roles: STAFF, feature: "tasks", unit: "U17", available: false },
  { id: "tasks", label: "Tasks", href: "/tasks", icon: "tasks", group: "work", roles: STAFF, feature: "tasks", unit: "U18", available: false },
  { id: "invoices", label: "Invoices", href: "/invoices", icon: "invoices", group: "money", roles: MANAGERS, feature: "invoices", unit: "U27", available: false },
  { id: "payments", label: "Payments", href: "/payments", icon: "payments", group: "money", roles: MANAGERS, feature: "invoices", unit: "U30", available: false },
  { id: "expenses", label: "Expenses", href: "/expenses", icon: "expenses", group: "money", roles: MANAGERS, feature: "invoices", unit: "U32", available: false },
  { id: "docs", label: "Docs", href: "/docs", icon: "docs", group: "docs", roles: STAFF, feature: "docs", unit: "U34", available: false },
  { id: "settings", label: "Settings", href: "/settings", icon: "settings", group: "footer", roles: MANAGERS, unit: "U12", available: false },
]

export type NavigationInput = {
  role: WorkspaceRole
  /** Whether the workspace's plan includes a feature (the studio layout passes entitlements `can`, U10). Defaults to allow. */
  can?: (feature: NavFeature) => boolean
  /** Whether the item's page exists. Defaults to the item's own flag. */
  isAvailable?: (item: NavItem) => boolean
  items?: readonly NavItem[]
}

/** The groups and items a role sees, in sidebar order; empty groups dropped. */
export function visibleNavigation({
  role,
  can = () => true,
  isAvailable = (item) => item.available,
  items = NAV_ITEMS,
}: NavigationInput): NavGroup[] {
  if (role === "client") return []
  const shown = items.filter(
    (item) => item.roles.includes(role) && isAvailable(item) && (!item.feature || can(item.feature)),
  )
  return GROUP_ORDER.flatMap((id) => {
    const groupItems = shown.filter((item) => item.group === id)
    return groupItems.length ? [{ id, label: GROUP_LABELS[id], items: groupItems }] : []
  })
}

/**
 * The item a path belongs to, for the active state and the breadcrumb. Matches
 * the item's own page and anything under it (`/clients/123` → Clients).
 */
export function navItemForPath(path: string, handle: string, items: readonly NavItem[] = NAV_ITEMS): NavItem | null {
  const base = `/w/${encodeURIComponent(handle)}`
  if (!path.startsWith(`${base}/`)) return null
  const rest = path.slice(base.length).split(/[?#]/)[0] ?? ""
  return items.find((item) => rest === item.href || rest.startsWith(`${item.href}/`)) ?? null
}

const ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  client: "Client",
}

/** The role in human words, for the account menu. */
export function roleLabel(role: WorkspaceRole): string {
  return ROLE_LABELS[role]
}
