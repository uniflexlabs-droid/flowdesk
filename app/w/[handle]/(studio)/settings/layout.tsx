import { Suspense } from "react"
import { connection } from "next/server"

import { Skeleton } from "@/components/ui/skeleton"
import { visibleSettingsSections } from "@/modules/settings"
import { SettingsNav } from "@/modules/settings/components/settings-nav"

import { loadShell } from "../_shell/load-shell"

// Settings (mvp-plan U12, prototype `.setw`): the section nav beside the
// section's page, stacked at 820px and below. Each page checks access itself
// (layouts don't re-render on navigation).

type Params = LayoutProps<"/w/[handle]/settings">["params"]

export default function SettingsLayout({ children, params }: LayoutProps<"/w/[handle]/settings">) {
  return (
    <div className="grid items-start gap-4 min-[821px]:grid-cols-[13.75rem_minmax(0,1fr)]">
      <Suspense fallback={<Skeleton className="h-12 w-full rounded-card min-[821px]:h-52" />}>
        <Nav params={params} />
      </Suspense>
      <div className="grid min-w-0 content-start gap-6">{children}</div>
    </div>
  )
}

async function Nav({ params }: { params: Params }) {
  await connection()
  const { handle } = await params
  const { workspace, membership } = await loadShell(handle)
  if (membership.role === "client") return null
  const sections = visibleSettingsSections({ role: membership.role, kind: workspace.kind })
  if (sections.length < 2) return null
  return <SettingsNav handle={workspace.handle} sections={sections} />
}
