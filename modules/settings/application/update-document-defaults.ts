import "server-only"

import { can } from "@/modules/entitlements"
import { loadEntitlements } from "@/modules/entitlements/server"
import { track } from "@/lib/analytics"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { updateSettingsRow } from "../data/settings"
import { toStoredSchedule } from "../domain/documents"
import type { DocumentDefaults } from "../schemas"
import { REMINDERS_NOT_IN_PLAN_MESSAGE, settingsError, type SettingsContext } from "./settings-errors"

/**
 * Settings › Documents (U12c): number prefixes, payment terms, the default
 * payment schedule, terms, invoice footer and reminders. Defaults only: an
 * issued document keeps what it was issued with (ST-03). Turning reminders on
 * needs `invoices.reminders` (rule 9); turning them off never does.
 */
export async function updateDocumentDefaults(ctx: SettingsContext, input: DocumentDefaults): Promise<Result<void>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    if (input.paymentRemindersEnabled === true) {
      const entitlements = await loadEntitlements({ supabase, workspaceId, requestId })
      if (!entitlements.ok) return entitlements
      if (!can(entitlements.data, "invoices.reminders")) {
        return err("LIMIT_REACHED", requestId, { message: REMINDERS_NOT_IN_PLAN_MESSAGE })
      }
    }

    const { prefixes } = input
    const { data, error } = await updateSettingsRow(supabase, workspaceId, {
      invoice_prefix: prefixes.invoice,
      retainer_prefix: prefixes.retainer,
      credit_note_prefix: prefixes.creditNote,
      receipt_prefix: prefixes.receipt,
      quotation_prefix: prefixes.quotation,
      scope_prefix: prefixes.scope,
      contract_prefix: prefixes.contract,
      payment_terms_days: input.paymentTermsDays,
      default_payment_schedule: toStoredSchedule(input.paymentSchedule),
      default_terms: input.defaultTerms,
      invoice_footer: input.invoiceFooter,
      ...(input.paymentRemindersEnabled === undefined
        ? {}
        : { payment_reminders_enabled: input.paymentRemindersEnabled }),
    })
    if (error) return settingsError(error, requestId, "settings.updateDocumentDefaults")
    if (data.length === 0) return err("FORBIDDEN", requestId)

    await track("settings_updated", { workspaceId, userId, requestId, section: "documents" })
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "settings.updateDocumentDefaults")
  }
}
