import "server-only"

import { createClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { publicEnv, serverEnv } from "@/lib/env"

// The secret-key client. It bypasses row-level security, so (mvp-plan §2.6,
// CLAUDE.md rule 2) it is used only in Inngest jobs, webhooks, test setup and
// the trusted flows a unit names, and every query on it sets workspace_id
// explicitly. Everything else uses the user-scoped clients in lib/server.ts and
// lib/client.ts. ESLint blocks imports from components and domain code.
//
// A new client per call: no module-level instance, no stored session.

export function createAdminClient() {
  const { NEXT_PUBLIC_SUPABASE_URL } = publicEnv()
  const { SUPABASE_SECRET_KEY } = serverEnv()
  if (!SUPABASE_SECRET_KEY) {
    throw new Error("SUPABASE_SECRET_KEY is missing; the admin client is unavailable")
  }
  return createClient<Database>(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
