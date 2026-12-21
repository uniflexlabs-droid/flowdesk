"use server"

import type { Result } from "@/lib/result"
import { businessSchema } from "@/modules/settings"
import { updateBusiness } from "@/modules/settings/server"

import { done, invalid, settingsManager } from "../_lib/settings-access"

// Settings › Business and tax (U12b): access, Zod, one use case, a Result (rule 12).

export async function updateBusinessAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await settingsManager(handle)
  if (!access.ok) return access.result
  const parsed = businessSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await updateBusiness(access.ctx, parsed.data))
}
