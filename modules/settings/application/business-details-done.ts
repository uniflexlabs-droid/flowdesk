import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

import { readSettingsRow } from "../data/settings"
import { businessDetailsComplete } from "../domain/business"

/**
 * The setup checklist's "Add business details" (U12b): the workspace's
 * business details are complete enough to invoice (businessDetailsComplete).
 * Throws on a read error, like the checklist's other checks.
 */
export async function businessDetailsDone({
  supabase,
  workspaceId,
}: {
  supabase: SupabaseClient<Database>
  workspaceId: string
}): Promise<boolean> {
  const { data, error } = await readSettingsRow(supabase, workspaceId)
  if (error) throw new Error(`Settings read failed: ${error.code}`)
  if (!data) return false
  return businessDetailsComplete({
    legalName: data.legal_name,
    addressLine1: data.address_line1,
    city: data.city,
    stateCode: data.state_code,
    pinCode: data.pin_code,
    gstRegistered: data.gst_registered,
    gstin: data.gstin,
  })
}
