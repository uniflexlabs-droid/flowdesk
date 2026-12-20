import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import { CircleAlertIcon, MailXIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { AuthCard, AuthIconTile } from "@/app/auth/_components/auth-card"
import { AuthShell } from "@/app/auth/_components/auth-shell"
import { param } from "@/app/auth/_components/search-params"
import { requestIp } from "@/lib/auth/rate-limits"
import { APP_NAME } from "@/lib/brand"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import { inviteAccessLabel, inviteTokenSchema } from "@/modules/identity"
import { WorkspaceMark } from "@/modules/identity/components/workspace-mark"
import { loadInvitePage, type InviteDetails } from "@/modules/identity/server"

import { AcceptInviteForm } from "./_components/accept-invite-form"
import { InviteWaysIn } from "./_components/invite-ways-in"
import { SignOutAndContinue } from "./_components/sign-out-and-continue"
import { acceptInviteAction, signOutToInviteAction } from "./actions"

// A link only for the person it was sent to: never indexed.
export const metadata: Metadata = { title: "Invite", robots: { index: false, follow: false } }

const UNUSABLE_TITLE = "This invite has expired or was cancelled"

// PG-02 §5.3: one page for every state of a member (or, from U14, client)
// invite. Proxy lets signed-out visitors in; the screen depends on the invite
// and the session, both read per request.
export default function InvitePage({ params, searchParams }: PageProps<"/invite/[token]">) {
  return (
    <AuthShell>
      <Suspense fallback={<div className="min-h-[420px] w-full max-w-[400px]" />}>
        <Invite params={params} searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  )
}

async function Invite({ params, searchParams }: Pick<PageProps<"/invite/[token]">, "params" | "searchParams">) {
  // getClaims() checks expiry against the clock, so this can't be prerendered.
  await connection()
  const [{ token: raw }, sp] = await Promise.all([params, searchParams])
  const parsed = inviteTokenSchema.safeParse({ token: raw })
  if (!parsed.success) return <Unusable />
  const { token } = parsed.data

  const loaded = await loadInvitePage(
    { supabase: await createClient(), ip: await requestIp(), requestId: await getRequestId() },
    { token },
    { viaGoogle: param(sp.via) === "google" },
  )
  if (!loaded.ok) {
    return (
      <AuthCard
        title="We couldn't open this invite"
        description={loaded.error.message}
        icon={
          <AuthIconTile tone="bg-coral">
            <CircleAlertIcon strokeWidth={1.8} />
          </AuthIconTile>
        }
      />
    )
  }

  const page = loaded.data
  switch (page.screen) {
    case "redirect":
      redirect(page.path)
    case "unusable":
      return <Unusable />
    case "wrong-account":
      return (
        <AuthCard
          title="This invite is for another email"
          description={
            page.viaGoogle
              ? `This Google account uses a different email. Use the invited email instead: ${page.maskedEmail}.`
              : `This invite to ${page.workspaceName} is for ${page.maskedEmail}.`
          }
          icon={
            <AuthIconTile tone="bg-amber">
              <MailXIcon strokeWidth={1.8} />
            </AuthIconTile>
          }
        >
          <SignOutAndContinue token={token} signOutToInvite={signOutToInviteAction} />
        </AuthCard>
      )
    case "signed-out":
      return (
        <InviteCard invite={page.invite}>
          <InviteWaysIn token={token} email={page.invite.email} />
        </InviteCard>
      )
    case "accept":
      return (
        <InviteCard invite={page.invite}>
          <AcceptInviteForm
            token={token}
            kind={page.invite.kind}
            workspaceName={page.invite.workspaceName}
            needsName={page.needsName}
            accept={acceptInviteAction}
          />
        </InviteCard>
      )
  }
}

/** Workspace, who invited them and the access (PG-02 §5.3, Accept screen). */
function InviteCard({ invite, children }: { invite: InviteDetails; children: React.ReactNode }) {
  const access = inviteAccessLabel(invite.kind, invite.role)
  const who = invite.inviterName ? `${invite.inviterName} invited you` : "You're invited"
  return (
    <AuthCard
      title={`Join ${invite.workspaceName}`}
      description={`${who} ${access}.`}
      icon={<WorkspaceMark name={invite.workspaceName} className="size-12 rounded-tile text-xl" />}
    >
      {children}
    </AuthCard>
  )
}

/** Unknown, cancelled or expired: one screen that never says which (PG-02 §8). */
function Unusable() {
  return (
    <AuthCard
      title={UNUSABLE_TITLE}
      description="Ask the person who invited you to send a new one."
      icon={
        <AuthIconTile tone="bg-amber">
          <MailXIcon strokeWidth={1.8} />
        </AuthIconTile>
      }
    >
      <Link href="/auth/login" className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}>
        Open {APP_NAME}
      </Link>
    </AuthCard>
  )
}
