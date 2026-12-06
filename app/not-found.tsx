import type { Metadata } from "next"
import Link from "next/link"
import { CompassIcon } from "lucide-react"

import { BrandLockup } from "@/components/flowdesk/brand-lockup"
import { buttonVariants } from "@/components/ui/button"
import { AuthCard, AuthIconTile } from "@/app/auth/_components/auth-card"

export const metadata: Metadata = { title: "Page not found" }

// The one 404 (mvp-plan §4.3, U09-AC-03): unknown paths, unknown workspace
// handles, workspaces the person isn't in and hidden records all show this
// page, outside any workspace shell, so it never reveals that something exists.
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-1 flex-col pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-8">
      <div className="pt-6">
        <BrandLockup />
      </div>
      <div className="grid flex-1 place-items-center py-12">
        <AuthCard
          title="Page not found"
          description="This page doesn't exist, or you don't have access to it. Check the link, or go back to your workspace."
          icon={
            <AuthIconTile tone="bg-amber">
              <CompassIcon strokeWidth={1.8} />
            </AuthIconTile>
          }
        >
          {/* /dashboard sends a signed-in person to their landing (PG-02 §4). */}
          <Link href="/dashboard" className={buttonVariants({ size: "lg", className: "w-full" })}>
            Go to my workspace
          </Link>
        </AuthCard>
      </div>
    </main>
  )
}
