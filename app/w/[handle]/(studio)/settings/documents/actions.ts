"use server"

import type { Result } from "@/lib/result"
import { documentDefaultsSchema } from "@/modules/settings"
import { updateDocumentDefaults } from "@/modules/settings/server"

import { done, invalid, settingsManager } from "../_lib/settings-access"

// Settings › Documents (U12c): access, Zod, one use case, a Result (rule 12).

export async function updateDocumentDefaultsAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await settingsManager(handle)
  if (!access.ok) return access.result
  const parsed = documentDefaultsSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await updateDocumentDefaults(access.ctx, parsed.data))
}
