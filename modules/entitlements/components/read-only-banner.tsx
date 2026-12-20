import { Lock } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

// Pricing §1.5 and §6.3: after a lapse or downgrade, data over the plan's
// limits stays and becomes read-only. Each module shows this where it applies.

export function ReadOnlyBanner({ children }: { children?: React.ReactNode }) {
  return (
    <Alert tone="neutral" role="status" data-testid="read-only-banner">
      <Lock strokeWidth={1.8} aria-hidden="true" />
      <AlertTitle>Read-only on your current plan</AlertTitle>
      <AlertDescription>{children ?? "Your data is safe. Upgrade to edit it again."}</AlertDescription>
    </Alert>
  )
}
