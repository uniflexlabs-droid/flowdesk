"use server"

import type { Result } from "@/lib/result"
import { paymentDetailsSchema } from "@/modules/settings"
import { updatePaymentDetails } from "@/modules/settings/server"

import { done, invalid, settingsManager } from "../_lib/settings-access"

// Settings › Payments (U12c): access, Zod, one use case, a Result (rule 12).

export async function updatePaymentDetailsAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await settingsManager(handle)
  if (!access.ok) return access.result
  const parsed = paymentDetailsSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await updatePaymentDetails(access.ctx, parsed.data))
}
