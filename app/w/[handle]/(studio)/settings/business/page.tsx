import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { PageHeader } from "@/components/flowdesk/page-header"
import { createClient } from "@/lib/server"
import { BusinessForm } from "@/modules/settings/components/business-form"
import { loadSettings } from "@/modules/settings/server"

import { loadShell } from "../../_shell/load-shell"
import { SettingsSkeleton } from "../_lib/settings-skeleton"
import { updateBusinessAction } from "./actions"

export const metadata: Metadata = { title: "Business and tax" }

type Props = PageProps<"/w/[handle]/settings/business">

// Settings › Business and tax (mvp-plan U12, ST-02): legal name, address,
// state, PIN, GST registration, GSTIN, PAN, default SAC and GST rate. Owner and
// Admin only (ST-01); anyone else gets the 404 (U12-AC-03).
export default function BusinessSettingsPage({ params }: Props) {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <BusinessSettings params={params} />
    </Suspense>
  )
}

async function BusinessSettings({ params }: Pick<Props, "params">) {
  await connection()
  const { handle } = await params
  const { user, workspace, membership, requestId } = await loadShell(handle)
  if (membership.role !== "owner" && membership.role !== "admin") notFound()

  const supabase = await createClient()
  const settings = await loadSettings({ supabase, userId: user.userId, workspaceId: workspace.id, requestId })
  if (!settings.ok) {
    // Access lost after the shell's check reads as no access (SI-BR-10).
    if (settings.error.code === "NOT_FOUND" || settings.error.code === "FORBIDDEN") notFound()
    throw new Error(`Settings failed (request ${requestId})`)
  }
  const { business } = settings.data
  const defaults = {
    legalName: business.legalName ?? "",
    addressLine1: business.addressLine1 ?? "",
    addressLine2: business.addressLine2 ?? "",
    city: business.city ?? "",
    stateCode: business.stateCode ?? "",
    pinCode: business.pinCode ?? "",
    gstRegistered: business.gstRegistered,
    gstin: business.gstin ?? "",
    pan: business.pan ?? "",
    defaultSacCode: business.defaultSacCode ?? "",
    defaultGstRateBp: business.defaultGstRateBp,
  }

  return (
    <>
      <PageHeader eyebrow="Settings" title="Business and tax" description="Printed on your quotations and invoices." />
      <BusinessForm
        // A fresh form after each save that changes the stored values.
        key={JSON.stringify(defaults)}
        defaults={defaults}
        save={updateBusinessAction.bind(null, workspace.handle)}
      />
    </>
  )
}
