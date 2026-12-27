import type { WorkspaceKind, WorkspaceRole } from "@/modules/identity"

// The Settings sections (mvp-plan U12, §3.5) and who sees each. Pages still
// check access themselves; this only decides what the section nav lists.
// Account is every staff member's own (ST-01); the Workspace group follows.

export type SettingsSection = {
  slug: string
  label: string
  group: "Account" | "Workspace"
  /** Staff roles that open it (ST-01: workspace settings are Owner and Admin; your account is yours). */
  roles: readonly WorkspaceRole[]
  kinds?: readonly WorkspaceKind[]
}

const MANAGERS = ["owner", "admin"] as const satisfies readonly WorkspaceRole[]

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  { slug: "account", label: "Account", group: "Account", roles: ["owner", "admin", "member"] },
  { slug: "workspace", label: "Workspace", group: "Workspace", roles: MANAGERS },
  { slug: "business", label: "Business and tax", group: "Workspace", roles: MANAGERS },
  { slug: "payments", label: "Payments", group: "Workspace", roles: MANAGERS },
  { slug: "documents", label: "Documents", group: "Workspace", roles: MANAGERS },
  { slug: "portal", label: "Client portal", group: "Workspace", roles: MANAGERS },
  // Members read the team list (§3.5, U11b).
  { slug: "team", label: "Team", group: "Workspace", roles: ["owner", "admin", "member"], kinds: ["business"] },
  { slug: "plan", label: "Plan", group: "Workspace", roles: MANAGERS },
  // Deleting is the Owner's alone (U12d). U44's export may widen it to Admins.
  { slug: "data", label: "Data and privacy", group: "Workspace", roles: ["owner"] },
]

export function visibleSettingsSections({ role, kind }: { role: WorkspaceRole; kind: WorkspaceKind }): SettingsSection[] {
  return SETTINGS_SECTIONS.filter(
    (section) => section.roles.includes(role) && (!section.kinds || section.kinds.includes(kind)),
  )
}

/** Where /settings sends this person: Workspace for the Owner and Admins, Account for Members; null (the 404) for clients. */
export function settingsLandingSlug(role: WorkspaceRole): string | null {
  if (role === "owner" || role === "admin") return "workspace"
  return role === "member" ? "account" : null
}
