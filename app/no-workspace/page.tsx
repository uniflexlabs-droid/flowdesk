import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import { LogOutIcon, UsersIcon } from "lucide-react"

import { Button, buttonVariants } from "@/components/ui/button"
import { AuthCard, AuthIconTile } from "@/app/auth/_components/auth-card"
import { AuthShell } from "@/app/auth/_components/auth-shell"
import { signOut } from "@/app/auth/actions"
import { createClient } from "@/lib/server"
import { NO_WORKSPACE_PATH } from "@/modules/identity"
import { resolvePostAuthPath } from "@/modules/identity/server"

export const metadata: Metadata = { title: "No workspace" }

// SI-BR-11: someone removed from every workspace, who owns none, lands here
// with a way to create their own. Anyone with a membership moves on.
export default function NoWorkspacePage() {
  return (
    <AuthShell>
      <AuthCard
        title="You're not part of any workspace"
        description="You no longer have access to a workspace. Create your own, or ask the studio to invite you again."
        icon={
          <AuthIconTile tone="bg-sky">
            <UsersIcon strokeWidth={1.8} />
          </AuthIconTile>
        }
      >
        <Suspense fallback={<div className="min-h-[104px]" />}>
          <Actions />
        </Suspense>
      </AuthCard>
    </AuthShell>
  )
}

async function Actions() {
  // Membership is read per request; the session check can't be prerendered.
  await connection()
  const path = await resolvePostAuthPath(await createClient())
  if (path !== NO_WORKSPACE_PATH && !path.startsWith(`${NO_WORKSPACE_PATH}?`)) redirect(path)

  return (
    <div className="grid gap-3">
      <Link href="/onboarding" className={buttonVariants({ variant: "default", size: "lg", className: "w-full" })}>
        Create a workspace
      </Link>
      <form action={signOut}>
        <Button type="submit" variant="outline" size="lg" className="w-full">
          <LogOutIcon strokeWidth={1.8} aria-hidden="true" />
          Sign out
        </Button>
      </form>
    </div>
  )
}
