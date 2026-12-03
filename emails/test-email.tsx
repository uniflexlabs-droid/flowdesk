import { z } from "zod"

import { EmailLayout, EmailText } from "./layout"

// A plain email that proves the pipeline end to end (U05-AC-01). Not linked
// from any screen; real templates arrive with their units.

export const testEmailProps = z.object({
  studioName: z.string().trim().max(80).optional(),
  message: z.string().trim().min(1).max(500),
})

export type TestEmailProps = z.infer<typeof testEmailProps>

export function TestEmail({ studioName, message }: TestEmailProps) {
  return (
    <EmailLayout preview={message} studioName={studioName}>
      <EmailText>{message}</EmailText>
    </EmailLayout>
  )
}

export const testEmailSubject = () => "Test email"
