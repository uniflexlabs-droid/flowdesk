import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { CircleAlertIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"

import { AuthCard, AuthIconTile } from "../_components/auth-card"
import { param } from "../_components/search-params"

export const metadata: Metadata = { title: "Something went wrong" }

// Plain copy per reason and one action. Never shows raw Supabase error text.
const REASONS = {
  expired: {
    title: "This link has expired",
    body: "This link has expired. Request a new one.",
    action: { label: "Request a new link", href: "/auth/login" },
  },
  "expired-reset": {
    title: "This link has expired",
    body: "This link has expired. Request a new one.",
    action: { label: "Send a new reset link", href: "/auth/forgot-password" },
  },
  used: {
    title: "This link was already used",
    body: "This link was already used. Sign in instead.",
    action: { label: "Sign in", href: "/auth/login" },
  },
  oauth: {
    title: "Google sign-in didn't finish",
    body: "Google sign-in was cancelled or failed. Try again.",
    action: { label: "Try again", href: "/auth/login" },
  },
  unknown: {
    title: "Something went wrong",
    body: "Something went wrong. Try again.",
    action: { label: "Back to sign in", href: "/auth/login" },
  },
} as const

type Reason = keyof typeof REASONS

export default function AuthErrorPage({ searchParams }: PageProps<"/auth/error">) {
  return (
    <Suspense fallback={<div className="min-h-[320px] w-full max-w-[400px]" />}>
      <AuthError searchParams={searchParams} />
    </Suspense>
  )
}

async function AuthError({ searchParams }: Pick<PageProps<"/auth/error">, "searchParams">) {
  const sp = await searchParams
  const raw = param(sp.reason)
  const reason: Reason = raw && Object.hasOwn(REASONS, raw) ? (raw as Reason) : "unknown"
  const copy = REASONS[reason]

  return (
    <AuthCard
      title={copy.title}
      description={copy.body}
      icon={
        <AuthIconTile tone="bg-coral">
          <CircleAlertIcon strokeWidth={1.8} />
        </AuthIconTile>
      }
    >
      <Link
        href={copy.action.href}
        className={buttonVariants({ variant: "default", size: "lg", className: "w-full" })}
      >
        {copy.action.label}
      </Link>
    </AuthCard>
  )
}
