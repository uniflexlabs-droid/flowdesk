import "server-only"

import { err, ok, toInternal, type Result } from "@/lib/result"

import { readPaymentDetailsRow, type PaymentDetailsRow } from "../data/settings"
import { maskAccountNumber, paymentDetailsComplete } from "../domain/payments"
import { settingsError, type SettingsContext } from "./settings-errors"

export type LoadedPaymentDetails = {
  upiId: string | null
  upiPayeeName: string | null
  bankAccountName: string | null
  /** "•••• 4321": the full number never leaves the server. */
  bankAccountNumberMasked: string | null
  bankIfsc: string | null
  bankName: string | null
  bankBranch: string | null
  showUpiOnInvoices: boolean
  showBankOnInvoices: boolean
  /** "Add payment details" on the setup checklist. */
  complete: boolean
}

export function toLoadedPaymentDetails(row: PaymentDetailsRow): LoadedPaymentDetails {
  return {
    upiId: row.upi_id,
    upiPayeeName: row.upi_payee_name,
    bankAccountName: row.bank_account_name,
    bankAccountNumberMasked: row.bank_account_number ? maskAccountNumber(row.bank_account_number) : null,
    bankIfsc: row.bank_ifsc,
    bankName: row.bank_name,
    bankBranch: row.bank_branch,
    showUpiOnInvoices: row.show_upi_on_invoices,
    showBankOnInvoices: row.show_bank_on_invoices,
    complete: paymentDetailsComplete({
      upiId: row.upi_id,
      bankAccountNumber: row.bank_account_number,
      bankIfsc: row.bank_ifsc,
    }),
  }
}

/**
 * Settings › Payments (U12c). Owner and Admin only: RLS hides the row from
 * everyone else (Q-10), which reads as NOT_FOUND.
 */
export async function loadPaymentDetails(ctx: SettingsContext): Promise<Result<LoadedPaymentDetails>> {
  const { supabase, workspaceId, requestId } = ctx
  try {
    const { data, error } = await readPaymentDetailsRow(supabase, workspaceId)
    if (error) return settingsError(error, requestId, "settings.loadPaymentDetails")
    if (!data) return err("NOT_FOUND", requestId)
    return ok(toLoadedPaymentDetails(data))
  } catch (error) {
    return toInternal(error, requestId, "settings.loadPaymentDetails")
  }
}
