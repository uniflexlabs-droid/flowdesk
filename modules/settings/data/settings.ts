import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

import { BRANDING_BUCKET } from "../domain/branding"

// Settings reads and writes (U12), all with the user-scoped client. The
// database decides who may change what: workspace rows only through the
// trusted functions (u12_workspace_settings), workspace_settings through RLS
// (Owner and Admin update, staff read).

type Client = SupabaseClient<Database>

export type SettingsRow = Database["public"]["Tables"]["workspace_settings"]["Row"]
export type SettingsUpdate = Omit<
  Database["public"]["Tables"]["workspace_settings"]["Update"],
  "workspace_id" | "created_at" | "updated_at"
>

export function readWorkspaceRow(supabase: Client, workspaceId: string) {
  return supabase
    .from("workspaces")
    .select("id, name, handle, kind, time_zone")
    .eq("id", workspaceId)
    .is("deleted_at", null)
    .maybeSingle()
}

export function readSettingsRow(supabase: Client, workspaceId: string) {
  return supabase.from("workspace_settings").select("*").eq("workspace_id", workspaceId).maybeSingle()
}

/**
 * Updates the workspace's settings row. RLS filters a caller who may not
 * change it, which shows as no row returned rather than an error.
 */
export function updateSettingsRow(supabase: Client, workspaceId: string, patch: SettingsUpdate) {
  return supabase.from("workspace_settings").update(patch).eq("workspace_id", workspaceId).select("workspace_id")
}

export function updateWorkspaceRpc(supabase: Client, input: { workspaceId: string; name: string; timeZone: string }) {
  return supabase.rpc("update_workspace", {
    p_workspace_id: input.workspaceId,
    p_name: input.name,
    p_time_zone: input.timeZone,
  })
}

export function changeHandleRpc(supabase: Client, input: { workspaceId: string; handle: string; requestId: string }) {
  return supabase.rpc("change_workspace_handle", {
    p_workspace_id: input.workspaceId,
    p_handle: input.handle,
    p_request_id: input.requestId,
  })
}

export function convertToBusinessRpc(supabase: Client, workspaceId: string, requestId: string) {
  return supabase.rpc("convert_to_business", { p_workspace_id: workspaceId, p_request_id: requestId })
}

/** Owner only, type-to-confirm (u12_delete_workspace): ends every membership at once. */
export function deleteWorkspaceRpc(supabase: Client, workspaceId: string, confirmName: string, requestId: string) {
  return supabase.rpc("delete_workspace", {
    p_workspace_id: workspaceId,
    p_confirm_name: confirmName,
    p_request_id: requestId,
  })
}

// --- Logo files in the public `branding` bucket -----------------------------------

export function brandingBucket(supabase: Client) {
  return supabase.storage.from(BRANDING_BUCKET)
}

export function logoPublicUrl(supabase: Client, path: string): string {
  return brandingBucket(supabase).getPublicUrl(path).data.publicUrl
}

// --- Payment details (U12c): Owner and Admin only, by RLS -------------------------

export type PaymentDetailsRow = Database["public"]["Tables"]["workspace_payment_details"]["Row"]
export type PaymentDetailsUpdate = Omit<
  Database["public"]["Tables"]["workspace_payment_details"]["Update"],
  "workspace_id" | "created_at" | "updated_at"
>

/** Hidden by RLS from anyone but the Owner and Admins: no row, not an error. */
export function readPaymentDetailsRow(supabase: Client, workspaceId: string) {
  return supabase.from("workspace_payment_details").select("*").eq("workspace_id", workspaceId).maybeSingle()
}

export function updatePaymentDetailsRow(supabase: Client, workspaceId: string, patch: PaymentDetailsUpdate) {
  return supabase
    .from("workspace_payment_details")
    .update(patch)
    .eq("workspace_id", workspaceId)
    .select("workspace_id")
}
