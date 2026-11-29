import { Suspense } from "react"
import type { Metadata } from "next"

import { SignUpForm } from "../_components/sign-up-form"
import { param } from "../_components/search-params"

export const metadata: Metadata = { title: "Create your workspace · FlowDesk" }

export default function SignUpPage({ searchParams }: PageProps<"/auth/sign-up">) {
  return (
    <Suspense fallback={<div className="min-h-[720px] w-full max-w-[400px]" />}>
      <SignUp searchParams={searchParams} />
    </Suspense>
  )
}

async function SignUp({ searchParams }: Pick<PageProps<"/auth/sign-up">, "searchParams">) {
  const sp = await searchParams
  return <SignUpForm next={param(sp.next)} />
}
