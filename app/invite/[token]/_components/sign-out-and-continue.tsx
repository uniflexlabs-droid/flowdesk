"use client"

import { useTransition } from "react"
import { Loader2Icon, LogOutIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

/** PG-02 §5.3, wrong account: sign out, then sign-in comes back to the invite. */
export function SignOutAndContinue({
  token,
  signOutToInvite,
}: {
  token: string
  signOutToInvite: (input: { token: string }) => Promise<void>
}) {
  const [pending, startTransition] = useTransition()

  return (
    <Button
      type="button"
      size="lg"
      className="w-full"
      disabled={pending}
      onClick={() => startTransition(() => signOutToInvite({ token }))}
    >
      {pending ? (
        <Loader2Icon strokeWidth={1.8} className="animate-spin" aria-hidden="true" />
      ) : (
        <LogOutIcon strokeWidth={1.8} aria-hidden="true" />
      )}
      Sign out and continue
    </Button>
  )
}
