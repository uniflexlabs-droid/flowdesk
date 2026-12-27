import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

import { readPaymentDetailsRow } from "../data/settings"
import { paymentDetailsComplete } from "../domain/payments"

/**
 * The setup checklist's "Add payment details" (U12c): a UPI ID or a bank
 * account is saved. The item is for the Owner and Admins, the only people
 * who can read the row. Throws on a read error, like the other checks.
 */
export async function paymentDetailsDone({
  supabase,
  workspaceId,
}: {
  supabase: SupabaseClient<Database>
  workspaceId: string
}): Promise<boolean> {
  const { data, error } = await readPaymentDetailsRow(supabase, workspaceId)
  if (error) throw new Error(`Payment details read failed: ${error.code}`)
  if (!data) return false
  return paymentDetailsComplete({
    upiId: data.upi_id,
    bankAccountNumber: data.bank_account_number,
    bankIfsc: data.bank_ifsc,
  })
}
