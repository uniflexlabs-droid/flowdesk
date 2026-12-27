import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

import { AVATARS_BUCKET } from "../domain/account"
import type { DataResult } from "./workspaces"

type Client = SupabaseClient<Database>

// Settings › Account (U12e): the caller's own profile row, photo files and
// sign-in checks. RLS and the column grant keep every write to the caller's
// own row (full_name, avatar_path only).

export type ProfileRow = { fullName: string | null; avatarPath: string | null }

export async function readProfile(supabase: Client, userId: string): Promise<DataResult<ProfileRow | null>> {
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, avatar_path")
    .eq("id", userId)
    .maybeSingle()
  if (error) return { data: null, error }
  return { data: data ? { fullName: data.full_name, avatarPath: data.avatar_path } : null, error: null }
}

/** Returns the rows changed: none means the row isn't the caller's. */
export async function updateProfileRow(
  supabase: Client,
  userId: string,
  values: { full_name?: string; avatar_path?: string | null },
) {
  return supabase.from("profiles").update(values).eq("id", userId).select("id")
}

export function avatarsBucket(supabase: Client) {
  return supabase.storage.from(AVATARS_BUCKET)
}

export function avatarPublicUrl(supabase: Client, path: string): string {
  return avatarsBucket(supabase).getPublicUrl(path).data.publicUrl
}

/** Checks the caller's current password; rate limited in the database. */
export async function verifyMyPassword(supabase: Client, password: string) {
  return supabase.rpc("verify_my_password", { p_password: password })
}
