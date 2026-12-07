import { Suspense } from "react"
import { connection } from "next/server"

import { BrandLockup } from "@/components/flowdesk/brand-lockup"
import { signOut } from "@/app/auth/actions"
import { visibleNavigation } from "@/modules/identity"
import { ShellProvider, ShellRequestId } from "@/modules/identity/components/shell-context"
import { StudioSidebar, StudioSidebarSkeleton } from "@/modules/identity/components/studio-sidebar"
import { StudioTopBar, StudioTopBarSkeleton } from "@/modules/identity/components/studio-top-bar"

import { switchWorkspaceAction } from "../actions"
import { loadShell } from "./_shell/load-shell"

// The frame every studio page lives in (U09a, DESIGN.md 3): the sidebar, then
// the main column with the sticky top bar and the page. The frame is static;
// the session-dependent sidebar and top bar stream in behind <Suspense>. Pages
// still check access themselves: layouts don't re-render on navigation.

type Params = LayoutProps<"/w/[handle]">["params"]

export default function StudioLayout({ children, params }: LayoutProps<"/w/[handle]">) {
  return (
    <ShellProvider>
      <div className="flex min-h-dvh w-full flex-1 flex-col min-[981px]:grid min-[981px]:grid-cols-[15.5rem_minmax(0,1fr)]">
        <Suspense fallback={<StudioSidebarSkeleton />}>
          <Sidebar params={params} />
        </Suspense>
        <div className="flex min-w-0 flex-col">
          <Suspense fallback={<StudioTopBarSkeleton />}>
            <TopBar params={params} />
          </Suspense>
          <main
            id="main"
            className="mx-auto grid w-full max-w-330 content-start gap-6 py-6 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:p-8"
          >
            {children}
          </main>
        </div>
      </div>
    </ShellProvider>
  )
}

async function Sidebar({ params }: { params: Params }) {
  await connection()
  const { handle } = await params
  const { user, workspace, membership, menu, requestId } = await loadShell(handle)
  const workspaceHome = `/w/${encodeURIComponent(workspace.handle)}`
  return (
    <>
      <ShellRequestId id={requestId} />
      <StudioSidebar
        handle={workspace.handle}
        // U10 passes the plan's entitlements here (SH-01); until then, allow.
        groups={visibleNavigation({ role: membership.role })}
        brand={<BrandLockup href={workspaceHome} />}
        account={{
          current: { handle: workspace.handle, name: workspace.name, role: membership.role },
          workspaces: menu.workspaces,
          fullName: menu.fullName,
          email: user.email,
          switchWorkspace: switchWorkspaceAction,
          signOut,
        }}
      />
    </>
  )
}

async function TopBar({ params }: { params: Params }) {
  await connection()
  const { handle } = await params
  const { workspace } = await loadShell(handle)
  return <StudioTopBar handle={workspace.handle} workspaceName={workspace.name} />
}
