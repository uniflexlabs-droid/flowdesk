import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { PageHeader } from "@/components/flowdesk/page-header"
import { createClient } from "@/lib/server"
import { UpgradePrompt } from "@/modules/entitlements/components/upgrade-prompt"
import { financialYearShortIn } from "@/modules/settings"
import { DocumentsForm } from "@/modules/settings/components/documents-form"
import { loadSettings } from "@/modules/settings/server"

import { loadShell } from "../../_shell/load-shell"
import { SettingsSkeleton } from "../_lib/settings-skeleton"
import { updateDocumentDefaultsAction } from "./actions"

export const metadata: Metadata = { title: "Documents" }

type Props = PageProps<"/w/[handle]/settings/documents">

// Settings › Documents (mvp-plan U12, §3.7, ST-03): number prefixes with the
// next number, payment terms and schedule, terms, invoice footer, reminders.
// Owner and Admin only (ST-01); anyone else gets the 404 (U12-AC-03).
export default function DocumentsSettingsPage({ params }: Props) {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <DocumentsSettings params={params} />
    </Suspense>
  )
}

async function DocumentsSettings({ params }: Pick<Props, "params">) {
  await connection()
  const { handle } = await params
  const { user, workspace, membership, requestId } = await loadShell(handle)
  if (membership.role !== "owner" && membership.role !== "admin") notFound()

  const supabase = await createClient()
  const settings = await loadSettings({ supabase, userId: user.userId, workspaceId: workspace.id, requestId })
  if (!settings.ok) {
    if (settings.error.code === "NOT_FOUND" || settings.error.code === "FORBIDDEN") notFound()
    throw new Error(`Settings failed (request ${requestId})`)
  }
  const { documents } = settings.data
  const defaults = {
    prefixes: documents.prefixes,
    paymentTermsDays: documents.paymentTermsDays,
    paymentSchedule: documents.paymentSchedule,
    defaultTerms: documents.defaultTerms ?? "",
    invoiceFooter: documents.invoiceFooter ?? "",
    // Without the feature the switch is locked and the stored value stays.
    ...(documents.canRemind ? { paymentRemindersEnabled: documents.paymentRemindersEnabled } : {}),
  }

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Documents"
        description="Defaults for new quotations, scopes and invoices. Changes apply to documents you issue from now on."
      />
      <DocumentsForm
        key={JSON.stringify(defaults)}
        defaults={defaults}
        financialYearShort={financialYearShortIn(settings.data.workspace.timeZone)}
        canRemind={documents.canRemind}
        upgradePrompt={
          <UpgradePrompt
            title="Reminders that chase for you"
            description="FlowDesk emails clients before and after an invoice is due, until it’s paid."
          />
        }
        save={updateDocumentDefaultsAction.bind(null, workspace.handle)}
      />
    </>
  )
}
