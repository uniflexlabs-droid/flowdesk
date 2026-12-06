import { LogOutIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { signOut } from "@/app/auth/actions"

/**
 * The card on the two placeholder workspace pages (U08b): workspace name, who
 * is signed in, and Log out. U09 replaces the studio page, U14 the portal.
 */
export function PlaceholderCard({ title, email }: { title: string; email: string | null }) {
  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {email ? (
          <CardDescription>
            Signed in as <span className="font-semibold text-ink">{email}</span>
          </CardDescription>
        ) : null}
      </CardHeader>
      <CardContent>
        <form action={signOut}>
          <Button type="submit" variant="outline">
            <LogOutIcon strokeWidth={1.8} aria-hidden="true" />
            Sign out
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

/** Eyebrow and heading shared by the placeholders, as on the old /dashboard. */
export function PlaceholderHeader({ eyebrow, heading }: { eyebrow: string; heading: string }) {
  return (
    <header className="grid gap-2">
      <p className="flex items-center gap-2 text-xs leading-4 font-semibold tracking-[0.04em] text-muted-foreground uppercase">
        <i aria-hidden="true" className="size-2.5 rounded-xs bg-lilac" />
        {eyebrow}
      </p>
      <h1 className="text-[40px] leading-11 font-bold tracking-[-0.045em] text-ink">{heading}</h1>
    </header>
  )
}

export const PLACEHOLDER_MAIN = "mx-auto grid w-full max-w-[1320px] gap-6 p-[max(1rem,env(safe-area-inset-left))] sm:p-8"
