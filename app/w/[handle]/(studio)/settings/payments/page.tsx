import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { PageHeader } from "@/components/flowdesk/page-header"
import { createClient } from "@/lib/server"
import { PaymentsForm } from "@/modules/settings/components/payments-form"
import { loadPaymentDetails } from "@/modules/settings/server"

import { loadShell } from "../../_shell/load-shell"
import { SettingsSkeleton } from "../_lib/settings-skeleton"
import { updatePaymentDetailsAction } from "./actions"

export const metadata: Metadata = { title: "Payments" }

type Props = PageProps<"/w/[handle]/settings/payments">

// Settings › Payments (mvp-plan U12): UPI, bank account and what invoices
// show. Owner and Admin only (ST-01, Q-10); anyone else gets the 404
// (U12-AC-03). The account number reaches the browser masked.
export default function PaymentsSettingsPage({ params }: Props) {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <PaymentsSettings params={params} />
    </Suspense>
  )
}

async function PaymentsSettings({ params }: Pick<Props, "params">) {
  await connection()
  const { handle } = await params
  const { user, workspace, membership, requestId } = await loadShell(handle)
  if (membership.role !== "owner" && membership.role !== "admin") notFound()

  const supabase = await createClient()
  const details = await loadPaymentDetails({ supabase, userId: user.userId, workspaceId: workspace.id, requestId })
  if (!details.ok) {
    if (details.error.code === "NOT_FOUND" || details.error.code === "FORBIDDEN") notFound()
    throw new Error(`Payment details failed (request ${requestId})`)
  }
  const payment = details.data
  const defaults = {
    upiId: payment.upiId ?? "",
    upiPayeeName: payment.upiPayeeName ?? "",
    bankAccountName: payment.bankAccountName ?? "",
    bankAccountNumber: "",
    bankAccountNumberConfirm: "",
    bankIfsc: payment.bankIfsc ?? "",
    bankName: payment.bankName ?? "",
    bankBranch: payment.bankBranch ?? "",
    showUpiOnInvoices: payment.showUpiOnInvoices,
    showBankOnInvoices: payment.showBankOnInvoices,
  }

  return (
    <>
      <PageHeader eyebrow="Settings" title="Payments" description="How clients pay you. Shown on your invoices." />
      <PaymentsForm
        // A fresh form after each save that changes the stored values.
        key={JSON.stringify([defaults, payment.bankAccountNumberMasked])}
        defaults={defaults}
        maskedAccountNumber={payment.bankAccountNumberMasked}
        save={updatePaymentDetailsAction.bind(null, workspace.handle)}
      />
    </>
  )
}
