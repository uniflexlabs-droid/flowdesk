import Link from "next/link"
import { CircleAlert, TriangleAlert } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import { usageLevel, type Entitlements } from "../domain/entitlements"
import { limitMessage, type MeterKey } from "../domain/usage"

// Pricing §6.3: an in-app notice at 80% and 100% of a limit. Shown on the page
// where the limit applies (U11 invites, U13 clients…); nothing at under 80%.

export function LimitBanner({
  entitlements,
  limit,
  planHref,
}: {
  entitlements: Entitlements
  limit: MeterKey
  /** Settings › Plan, for Owners and Admins; omitted for Members. */
  planHref?: string
}) {
  const message = limitMessage(entitlements, limit)
  if (!message) return null
  const full = usageLevel(entitlements, limit) === "full"
  const Icon = full ? CircleAlert : TriangleAlert
  return (
    <Alert tone={full ? "error" : "warning"} role="status" data-testid="limit-banner" data-level={full ? "full" : "warning"}>
      <Icon strokeWidth={1.8} aria-hidden="true" />
      <AlertTitle>{full ? "Limit reached" : "Nearing your limit"}</AlertTitle>
      <AlertDescription>
        {message}
        {planHref ? (
          <>
            {" "}
            <Link href={planHref}>See plan</Link>
          </>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
