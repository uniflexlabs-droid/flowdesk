import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { PageHeader } from "@/components/flowdesk/page-header"
import { formatDate } from "@/lib/dates"
import { publicEnv } from "@/lib/env"
import { createClient } from "@/lib/server"
import { UpgradePrompt } from "@/modules/entitlements/components/upgrade-prompt"
import { BrandColorPicker } from "@/modules/settings/components/brand-color-picker"
import { ConvertToBusiness } from "@/modules/settings/components/convert-to-business"
import { WorkspaceLink } from "@/modules/settings/components/handle-dialog"
import { LogoUpload } from "@/modules/settings/components/logo-upload"
import { SectionCard } from "@/modules/settings/components/section-card"
import type { WorkspaceActions } from "@/modules/settings/components/settings-types"
import { WorkspaceForm } from "@/modules/settings/components/workspace-form"
import { loadSettings } from "@/modules/settings/server"

import { loadPlan } from "../../_shell/load-plan"
import { SettingsSkeleton } from "../_lib/settings-skeleton"
import { loadShell } from "../../_shell/load-shell"
import {
  changeHandleAction,
  convertToBusinessAction,
  createLogoUploadAction,
  removeLogoAction,
  saveLogoAction,
  updateBrandColorAction,
  updateWorkspaceAction,
} from "./actions"

export const metadata: Metadata = { title: "Workspace settings" }

type Props = PageProps<"/w/[handle]/settings/workspace">

// Settings › Workspace (mvp-plan U12): name, time zone, working hours, the
// workspace link, logo, brand colour, and Freelancer → Business. Owner and
// Admin only (ST-01); anyone else gets the 404 (U12-AC-03).
export default function WorkspaceSettingsPage({ params }: Props) {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <WorkspaceSettings params={params} />
    </Suspense>
  )
}

async function WorkspaceSettings({ params }: Pick<Props, "params">) {
  await connection()
  const { handle } = await params
  const { user, workspace, membership, requestId } = await loadShell(handle)
  if (membership.role !== "owner" && membership.role !== "admin") notFound()

  const supabase = await createClient()
  const [settings, { plan }] = await Promise.all([
    loadSettings({ supabase, userId: user.userId, workspaceId: workspace.id, requestId }),
    loadPlan(handle),
  ])
  if (!settings.ok) {
    // Access lost after the shell's check reads as no access (SI-BR-10).
    if (settings.error.code === "NOT_FOUND" || settings.error.code === "FORBIDDEN") notFound()
    throw new Error(`Settings failed (request ${requestId})`)
  }
  const { workspace: ws, branding, workingHours } = settings.data

  const bind = <A extends unknown[], R>(action: (handle: string, ...args: A) => R) =>
    action.bind(null, ws.handle) as (...args: A) => R
  const actions: WorkspaceActions = {
    updateWorkspace: bind(updateWorkspaceAction),
    changeHandle: bind(changeHandleAction),
    createLogoUpload: bind(createLogoUploadAction),
    saveLogo: bind(saveLogoAction),
    removeLogo: bind(removeLogoAction),
    updateBrandColor: bind(updateBrandColorAction),
    convertToBusiness: bind(convertToBusinessAction),
  }

  const siteUrl = (publicEnv().NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "")
  const trialEndsOn =
    plan?.status === "trialing" && plan.trialEndsAt ? formatDate(new Date(plan.trialEndsAt), ws.timeZone) : null

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Workspace"
        description="How your workspace is named, when your team works, and how you look to clients."
      />

      <WorkspaceForm
        // A fresh form after each save that changes the stored values.
        key={`${ws.name}|${ws.timeZone}|${workingHours.days.join(",")}|${workingHours.startsAt}|${workingHours.endsAt}`}
        kind={ws.kind}
        defaults={{
          name: ws.name,
          timeZone: ws.timeZone,
          workingDays: workingHours.days,
          workStartsAt: workingHours.startsAt,
          workEndsAt: workingHours.endsAt,
        }}
        save={actions.updateWorkspace}
      />

      <WorkspaceLink handle={ws.handle} siteUrl={siteUrl} change={actions.changeHandle} />

      <SectionCard title="Branding" description="Your logo goes on quotations, invoices and your client portal.">
        <LogoUpload logoUrl={branding.logoUrl} actions={actions} />
        <div className="grid gap-3 border-t border-line pt-5">
          <p className="text-sm leading-5 font-semibold text-ink">Brand colour</p>
          {!branding.canBrand ? (
            <UpgradePrompt
              title="Your client portal in your colour"
              description="Pick a brand colour for the portal your clients see."
            />
          ) : null}
          <BrandColorPicker
            value={branding.brandColor}
            canBrand={branding.canBrand}
            workspaceName={ws.name}
            logoUrl={branding.logoUrl}
            save={actions.updateBrandColor}
          />
        </div>
      </SectionCard>

      {ws.kind === "freelancer" ? (
        <ConvertToBusiness
          workspaceName={ws.name}
          isOwner={membership.role === "owner"}
          trialEndsOn={trialEndsOn}
          convert={actions.convertToBusiness}
        />
      ) : null}
    </>
  )
}
