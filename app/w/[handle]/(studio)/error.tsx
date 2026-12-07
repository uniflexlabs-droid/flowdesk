"use client"

import { useEffect } from "react"
import { RotateCcwIcon, TriangleAlertIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { AuthCard, AuthIconTile } from "@/app/auth/_components/auth-card"
import { useShellRequestId } from "@/modules/identity/components/shell-context"

// The studio route's error boundary (mvp-plan §4.3): shown inside the shell
// when a page fails unexpectedly. The reference is the server error's digest,
// which the server log carries, or else the page load's request ID.
export default function StudioError({ error, retry }: { error: unknown; retry: () => void }) {
  const requestId = useShellRequestId()
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null
  const reference = digest ?? requestId

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="grid justify-items-center py-12">
      <AuthCard
        title="Something went wrong"
        description="This page didn't load. Try again, and if it keeps happening, send us the reference below."
        icon={
          <AuthIconTile tone="bg-coral">
            <TriangleAlertIcon strokeWidth={1.8} />
          </AuthIconTile>
        }
      >
        <Button size="lg" className="w-full" onClick={() => retry()}>
          <RotateCcwIcon strokeWidth={1.8} aria-hidden="true" />
          Try again
        </Button>
        {reference ? (
          <p className="text-xs leading-4 text-muted-foreground">
            Reference <span className="num select-all">{reference}</span>
          </p>
        ) : null}
      </AuthCard>
    </div>
  )
}
