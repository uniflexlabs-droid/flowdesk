"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import { KeyRoundIcon, LaptopIcon, MailIcon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/flowdesk/confirm-dialog"
import { SAVE_FAILED_MESSAGE } from "@/components/flowdesk/form-errors"
import { SectionCard } from "@/components/flowdesk/section-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { siteUrl } from "@/lib/auth/site-url"
import { createClient } from "@/lib/client"

import type { SignInMethods } from "../domain/account"
import type { AccountActions } from "./account-types"

// Settings › Account (U12e): ways to sign in, and signing out other devices
// (PG-02 SI-BR-09). Supabase has no API to list sessions, so there's no list.

const LINK_FAILED = "We couldn't start linking Google. Try again."

function MethodRow({
  icon,
  title,
  detail,
  children,
}: {
  icon: React.ReactNode
  title: string
  detail: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="grid size-9 shrink-0 place-items-center rounded-row bg-surface-2 text-ink" aria-hidden="true">
        {icon}
      </span>
      <div className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-sm leading-5 font-semibold text-ink">{title}</span>
        <span className="truncate text-xs leading-4 text-muted-foreground">{detail}</span>
      </div>
      {children}
    </li>
  )
}

export function SignInMethodsCard({
  email,
  methods,
  googleEnabled,
  returnTo,
  unlinkGoogle,
}: {
  email: string | null
  methods: SignInMethods
  /** Whether the Google provider is on (NEXT_PUBLIC_GOOGLE_AUTH_ENABLED). */
  googleEnabled: boolean
  /** This page's path, where linking comes back to. */
  returnTo: string
  unlinkGoogle: AccountActions["unlinkGoogle"]
}) {
  const [linking, setLinking] = useState(false)
  const linked = methods.googleEmail !== null

  async function link() {
    setLinking(true)
    try {
      // The browser client stores the PKCE verifier /auth/callback needs.
      const { error } = await createClient().auth.linkIdentity({
        provider: "google",
        options: { redirectTo: siteUrl("/auth/callback", { next: returnTo, link: "google" }) },
      })
      // On success the browser is already leaving for Google.
      if (error) {
        setLinking(false)
        toast.error(LINK_FAILED)
      }
    } catch {
      setLinking(false)
      toast.error(LINK_FAILED)
    }
  }

  async function unlink() {
    const result = await unlinkGoogle().catch(() => null)
    if (!result?.ok) {
      toast.error((result && !result.ok && result.error.message) || SAVE_FAILED_MESSAGE)
      throw new Error("unlink failed")
    }
    toast.success("Google unlinked.")
  }

  return (
    <SectionCard title="Sign-in methods" description="The ways you can get into your account.">
      <ul className="grid divide-y divide-line">
        <MethodRow
          icon={<MailIcon strokeWidth={1.8} className="size-4" />}
          title="Email link or code"
          detail={email ? `Sent to ${email}` : "Sent to your email"}
        >
          <Badge tone="good">On</Badge>
        </MethodRow>
        <MethodRow
          icon={<KeyRoundIcon strokeWidth={1.8} className="size-4" />}
          title="Password"
          detail="Change it or set one in Password above."
        />
        {googleEnabled || linked ? (
          <MethodRow
            icon={<Image src="/brand/google.svg" alt="" width={16} height={16} unoptimized />}
            title="Google"
            detail={linked ? `Linked to ${methods.googleEmail}` : "Use the Google account for your email."}
          >
            {linked ? (
              <ConfirmDialog
                trigger={
                  <Button type="button" variant="outline" size="sm">
                    Unlink
                  </Button>
                }
                title="Unlink Google?"
                description="You can still sign in with an email link or code, or a password."
                confirmLabel="Unlink Google"
                destructive
                onConfirm={unlink}
              />
            ) : (
              <Button type="button" variant="outline" size="sm" loading={linking} onClick={link}>
                Link Google
              </Button>
            )}
          </MethodRow>
        ) : null}
      </ul>
    </SectionCard>
  )
}

export function DevicesCard({ signOutOthers }: { signOutOthers: AccountActions["signOutOtherDevices"] }) {
  const [pending, startTransition] = useTransition()

  function run() {
    startTransition(async () => {
      const result = await signOutOthers().catch(() => null)
      if (result?.ok) toast.success("Signed out of other devices.")
      else toast.error((result && !result.ok && result.error.message) || SAVE_FAILED_MESSAGE)
    })
  }

  return (
    <SectionCard title="Devices" description="Lost a phone or used a shared computer? End those sessions.">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-row bg-surface-2 text-ink" aria-hidden="true">
          <LaptopIcon strokeWidth={1.8} className="size-4" />
        </span>
        <p className="min-w-0 flex-1 text-sm leading-5 text-body">You stay signed in here.</p>
        <Button type="button" variant="outline" size="sm" loading={pending} onClick={run}>
          Sign out of other devices
        </Button>
      </div>
    </SectionCard>
  )
}
