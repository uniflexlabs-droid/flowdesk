import { z } from "zod"

import { EmailButton, EmailLayout, EmailText } from "./layout"

// Sent to the Owner when a trial ends and the workspace moves to the fallback
// plan (EN-02, U10-AC-03). The plan name comes from the database, never from code.

export const trialEndedProps = z.object({
  workspaceName: z.string().trim().min(1).max(80),
  planName: z.string().trim().min(1).max(40),
  workspaceUrl: z.url(),
})

export type TrialEndedProps = z.infer<typeof trialEndedProps>

export function TrialEndedEmail({ workspaceName, planName, workspaceUrl }: TrialEndedProps) {
  return (
    <EmailLayout preview={`${workspaceName} is now on ${planName}`} studioName={workspaceName}>
      <EmailText>Your free trial has ended.</EmailText>
      <EmailText>
        {`${workspaceName} is now on the ${planName} plan. Your data is safe. Anything over the plan's limits is read-only until you upgrade.`}
      </EmailText>
      <EmailButton href={workspaceUrl}>Open workspace</EmailButton>
    </EmailLayout>
  )
}

export const trialEndedSubject = () => "Your trial has ended"
