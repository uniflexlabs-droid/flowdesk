import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { email as emailSchema } from "@/lib/auth/schemas"

import { AuthCard } from "../_components/auth-card"
import { param } from "../_components/search-params"
import { VerifyCodeForm } from "../_components/verify-code-form"

export const metadata: Metadata = { title: "Enter your code · FlowDesk" }

export default function VerifyPage({ searchParams }: PageProps<"/auth/verify">) {
  return (
    <Suspense fallback={<div className="min-h-[420px] w-full max-w-[400px]" />}>
      <Verify searchParams={searchParams} />
    </Suspense>
  )
}

async function Verify({ searchParams }: Pick<PageProps<"/auth/verify">, "searchParams">) {
  const sp = await searchParams
  const parsed = emailSchema.safeParse(param(sp.email))
  const next = param(sp.next)

  if (!parsed.success) {
    return (
      <AuthCard
        title="Enter your code"
        description="We need your email to check the code. Request a new sign-in email to continue."
      >
        <Link
          href="/auth/login"
          className={buttonVariants({ variant: "default", size: "lg", className: "w-full" })}
        >
          Back to sign in
        </Link>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title="Enter your code"
      description={
        <>
          Type the 6-digit code we sent to{" "}
          <strong className="font-semibold text-ink">{parsed.data}</strong>.
        </>
      }
    >
      <VerifyCodeForm email={parsed.data} next={next} />
      <p className="text-sm text-muted-foreground">
        <Link href="/auth/login" className={buttonVariants({ variant: "link", className: "text-sm" })}>
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  )
}
