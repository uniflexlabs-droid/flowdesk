import "server-only"

import { track } from "@/lib/analytics"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { readPaymentDetailsRow, updatePaymentDetailsRow, type PaymentDetailsUpdate } from "../data/settings"
import { PAYMENT_MESSAGES, hasBankAccount, type PaymentDetailsSettings } from "../schemas"
import { settingsError, type SettingsContext } from "./settings-errors"

/**
 * Settings › Payments (U12c): UPI, bank account and what invoices show.
 * A blank account number keeps the saved one; clearing every bank field
 * removes the account. The database audits which fields changed.
 */
export async function updatePaymentDetails(ctx: SettingsContext, input: PaymentDetailsSettings): Promise<Result<void>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const current = await readPaymentDetailsRow(supabase, workspaceId)
    if (current.error) return settingsError(current.error, requestId, "settings.updatePaymentDetails")
    // Hidden by RLS: not the Owner or an Admin.
    if (!current.data) return err("FORBIDDEN", requestId)

    const keepsBank = hasBankAccount(input)
    if (keepsBank && !input.bankAccountNumber && !current.data.bank_account_number) {
      return err("VALIDATION", requestId, {
        fieldErrors: { bankAccountNumber: [PAYMENT_MESSAGES.accountNumberRequired] },
      })
    }

    const patch: PaymentDetailsUpdate = {
      upi_id: input.upiId,
      upi_payee_name: input.upiPayeeName,
      bank_account_name: keepsBank ? input.bankAccountName : null,
      bank_ifsc: keepsBank ? input.bankIfsc : null,
      bank_name: keepsBank ? input.bankName : null,
      bank_branch: keepsBank ? input.bankBranch : null,
      show_upi_on_invoices: input.showUpiOnInvoices,
      show_bank_on_invoices: input.showBankOnInvoices,
    }
    if (!keepsBank) patch.bank_account_number = null
    else if (input.bankAccountNumber) patch.bank_account_number = input.bankAccountNumber

    const { data, error } = await updatePaymentDetailsRow(supabase, workspaceId, patch)
    if (error) return settingsError(error, requestId, "settings.updatePaymentDetails")
    if (data.length === 0) return err("FORBIDDEN", requestId)

    await track("settings_updated", { workspaceId, userId, requestId, section: "payments" })
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "settings.updatePaymentDetails")
  }
}
