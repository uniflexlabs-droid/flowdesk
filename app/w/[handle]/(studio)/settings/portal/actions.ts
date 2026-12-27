"use server"

import type { Result } from "@/lib/result"
import { portalDefaultsSchema } from "@/modules/settings"
import { updatePortalDefaults } from "@/modules/settings/server"

import { done, invalid, settingsManager } from "../_lib/settings-access"

// Settings › Client portal (U12c): access, Zod, one use case, a Result (rule 12).

export async function updatePortalDefaultsAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await settingsManager(handle)
  if (!access.ok) return access.result
  const parsed = portalDefaultsSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await updatePortalDefaults(access.ctx, parsed.data))
}
