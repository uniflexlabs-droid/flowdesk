import Link from "next/link"
import { ArrowRight, Check } from "lucide-react"
import { cn } from "cn"

import { Card, CardHeader, CardTitle } from "@/components/ui/card"

import type { SetupChecklist as Checklist } from "../domain/setup-checklist"

// The dashboard's setup checklist (mvp-plan U09): a card with "N of M done" and
// a row per step. Steps not done link to their page; done ones are ticked.

export function SetupChecklist({ handle, checklist }: { handle: string; checklist: Checklist }) {
  const base = `/w/${encodeURIComponent(handle)}`
  return (
    <Card data-testid="setup-checklist" role="region" aria-labelledby="setup-checklist-title">
      <CardHeader className="border-b">
        <CardTitle>
          <h2 id="setup-checklist-title">Finish setting up</h2>
        </CardTitle>
        <p className="text-sm leading-5 text-muted-foreground">
          <span className="num">
            {checklist.doneCount} of {checklist.total}
          </span>{" "}
          done
        </p>
      </CardHeader>
      <ul className="flex flex-col px-(--card-spacing)">
        {checklist.items.map((item) => (
          <li
            key={item.id}
            data-testid="setup-item"
            data-done={item.done}
            className="flex items-center gap-3 border-b border-line py-3 last:border-b-0"
          >
            <span
              aria-hidden="true"
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full",
                item.done ? "bg-lime text-ink" : "border-[1.5px] border-line-strong",
              )}
            >
              {item.done ? <Check className="size-3.5" strokeWidth={1.8} /> : null}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <p className={cn("text-sm leading-5 font-semibold", item.done ? "text-muted-foreground" : "text-ink")}>
                {item.label}
                {item.done ? <span className="sr-only"> (done)</span> : null}
              </p>
              <p className="text-sm leading-5 text-muted-foreground">{item.description}</p>
            </div>
            {item.done ? null : (
              <Link
                href={`${base}${item.href}`}
                aria-label={`Start: ${item.label}`}
                className="flex shrink-0 items-center gap-1 text-sm leading-5 font-semibold text-violet hover:underline"
              >
                Start
                <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}
