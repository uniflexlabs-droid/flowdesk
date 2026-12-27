import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { ok, toInternal, type Result } from "@/lib/result"
import { businessDetailsDone, paymentDetailsDone } from "@/modules/settings/server"

import { teamSetupCounts } from "../data/team"
import type { WorkspaceRole } from "../domain/landing"
import {
  SETUP_ITEMS,
  setupChecklist,
  visibleSetupItems,
  type SetupChecklist,
  type SetupItem,
  type SetupItemId,
} from "../domain/setup-checklist"
import type { WorkspaceKind } from "../domain/workspace-setup"

export type SetupCheckContext = {
  /** The user-scoped client: each check reads only what the caller may see. */
  supabase: SupabaseClient<Database>
  workspaceId: string
}

/** Whether a setup item's data exists. */
export type SetupCheck = (ctx: SetupCheckContext) => Promise<boolean>

/**
 * One check per item, added by the unit that flips the item's `available`
 * (through the owning module's server.ts).
 */
export const SETUP_CHECKS: Partial<Record<SetupItemId, SetupCheck>> = {
  // U12b: legal name, address, state, PIN, and a GSTIN when registered.
  "business-details": businessDetailsDone,
  // U12c: a UPI ID or a bank account.
  "payment-details": paymentDetailsDone,
  // U11: someone besides the Owner is on the team, or an invite is out.
  "invite-team": async ({ supabase, workspaceId }) => {
    const { otherStaff, openInvites } = await teamSetupCounts(supabase, workspaceId)
    return otherStaff + openInvites > 0
  },
}

export type LoadSetupChecklistContext = SetupCheckContext & {
  role: WorkspaceRole
  kind: WorkspaceKind
  requestId: string
  /** For tests; default to the registry and its checks. */
  items?: readonly SetupItem[]
  checks?: Partial<Record<SetupItemId, SetupCheck>>
}

/**
 * The dashboard's setup checklist for this person in this workspace: the items
 * they see, each done when its data exists (mvp-plan U09). Runs only the
 * visible items' checks, in parallel.
 */
export async function loadSetupChecklist({
  supabase,
  workspaceId,
  role,
  kind,
  requestId,
  items = SETUP_ITEMS,
  checks = SETUP_CHECKS,
}: LoadSetupChecklistContext): Promise<Result<SetupChecklist>> {
  const visible = visibleSetupItems({ role, kind, items })
  try {
    const results = await Promise.all(
      visible.map(async (item) => {
        const check = checks[item.id]
        if (!check) throw new Error(`Setup item ${item.id} is available but has no done check`)
        return [item.id, await check({ supabase, workspaceId })] as const
      }),
    )
    const done = new Set(results.filter(([, isDone]) => isDone).map(([id]) => id))
    return ok(setupChecklist(visible, done))
  } catch (error) {
    return toInternal(error, requestId, "identity.loadSetupChecklist")
  }
}
