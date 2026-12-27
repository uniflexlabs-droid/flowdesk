import { Suspense } from "react"
import { connection } from "next/server"

import { BrandLockup } from "@/components/flowdesk/brand-lockup"
import { signOut } from "@/app/auth/actions"
import { can, daysLeftText, trialDaysLeft, usageText, type Entitlements } from "@/modules/entitlements"
import { PlanCard } from "@/modules/entitlements/components/plan-card"
import type { WorkspacePlan } from "@/modules/entitlements/server"
import { invitableRoles, visibleNavigation } from "@/modules/identity"
import { settingsLandingSlug } from "@/modules/settings"
import { ShellProvider, ShellRequestId } from "@/modules/identity/components/shell-context"
import { StudioSidebar, StudioSidebarSkeleton } from "@/modules/identity/components/studio-sidebar"
import { StudioTopBar, StudioTopBarSkeleton } from "@/modules/identity/components/studio-top-bar"

import { switchWorkspaceAction } from "../actions"
import { loadPlan } from "./_shell/load-plan"
import { loadShell } from "./_shell/load-shell"

/** The plan card's line: trial days left, else seats used. */
function planCardDetail(plan: WorkspacePlan, entitlements: Entitlements, now: Date): string {
  if (plan.status === "trialing" && plan.trialEndsAt) {
    return `Trial · ${daysLeftText(trialDaysLeft(plan.trialEndsAt, now))}`
  }
  return `Seats ${usageText(entitlements, "seats.included")}`
}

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
  const { entitlements, plan } = await loadPlan(handle)
  const workspaceHome = `/w/${encodeURIComponent(workspace.handle)}`
  return (
    <>
      <ShellRequestId id={requestId} />
      <StudioSidebar
        handle={workspace.handle}
        // Items whose feature the plan switches off are hidden (SH-01, U10).
        groups={visibleNavigation({ role: membership.role, can: (feature) => can(entitlements, feature) })}
        brand={<BrandLockup href={workspaceHome} />}
        planCard={
          plan ? (
            <PlanCard
              planName={plan.planName}
              detail={planCardDetail(plan, entitlements, new Date())}
              href={`${workspaceHome}/settings/plan`}
            />
          ) : null
        }
        account={{
          current: { handle: workspace.handle, name: workspace.name, role: membership.role },
          workspaces: menu.workspaces,
          fullName: menu.fullName,
          avatarUrl: menu.avatarUrl,
          email: user.email,
          switchWorkspace: switchWorkspaceAction,
          signOut,
          // PG-02 §6: Owner and Admin of a Business workspace (SI-AC-12).
          inviteHref:
            workspace.kind === "business" && invitableRoles(membership.role).length > 0
              ? `${workspaceHome}/settings/team?invite=1`
              : null,
          settingsHref: settingsLandingSlug(membership.role) ? `${workspaceHome}/settings` : null,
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
