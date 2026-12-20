import { Sparkles } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"

// Shown in place of a feature the plan doesn't include (U10): what it does and
// how to get it. Names no plan or price (PR-BR-03); upgrading means contacting
// us until self-serve billing (U46).

export const BETA_UPGRADE_TEXT = "Contact us during beta to upgrade."

export function UpgradePrompt({ title, description }: { title: string; description: string }) {
  return (
    <Card data-testid="upgrade-prompt" role="region" aria-labelledby="upgrade-prompt-title">
      <CardContent className="flex flex-col items-start gap-3">
        <span aria-hidden="true" className="grid size-10 place-items-center rounded-tile bg-lilac text-ink">
          <Sparkles strokeWidth={1.8} className="size-5" />
        </span>
        <div className="grid gap-1">
          <p className="text-[11px] leading-4 font-semibold tracking-[.04em] text-muted-foreground uppercase">Not on your plan</p>
          <h2 id="upgrade-prompt-title" className="text-lg leading-6 font-semibold text-ink">
            {title}
          </h2>
          <p className="text-sm leading-5 text-body">{description}</p>
        </div>
        <p className="text-sm leading-5 text-muted-foreground">{BETA_UPGRADE_TEXT}</p>
      </CardContent>
    </Card>
  )
}
