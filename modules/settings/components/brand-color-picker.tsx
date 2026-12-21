"use client"

import { useState, useTransition } from "react"
import { BanIcon } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { BRAND_COLORS, brandColorLabel, brandColorVar, type BrandColor } from "../domain/branding"
import { SAVE_FAILED_MESSAGE, type WorkspaceActions } from "./settings-types"

// Brand colour (mvp-plan U12, prototype `.swl` / `.swc` / `.brprev`): the
// eight presets as round swatches, plus None, saved on click. A plan feature
// (branding.portal, rule 9): without it the swatches are disabled and the page
// shows the upgrade prompt above them. U14 applies the colour to the portal.

/** Presets dark enough for white text in the preview; the rest use ink. */
const DARK: ReadonlySet<BrandColor> = new Set(["ink", "violet", "orchid", "coral"])

export function BrandColorPicker({
  value,
  canBrand,
  workspaceName,
  logoUrl,
  save,
}: {
  value: BrandColor | null
  canBrand: boolean
  workspaceName: string
  logoUrl: string | null
  save: WorkspaceActions["updateBrandColor"]
}) {
  const [selected, setSelected] = useState<BrandColor | null>(value)
  const [pending, startTransition] = useTransition()
  const disabled = !canBrand || pending

  function pick(next: BrandColor | null) {
    if (next === selected || disabled) return
    const previous = selected
    setSelected(next)
    startTransition(async () => {
      try {
        const result = await save({ brandColor: next })
        if (result.ok) {
          toast.success(next ? `Brand colour set to ${brandColorLabel(next)}.` : "Brand colour removed.")
          return
        }
        setSelected(previous)
        toast.error(result.error.message || SAVE_FAILED_MESSAGE)
      } catch {
        setSelected(previous)
        toast.error(SAVE_FAILED_MESSAGE)
      }
    })
  }

  const swatch =
    "size-7.5 shrink-0 rounded-full border-3 border-background ring-[1.5px] ring-line-strong transition-shadow duration-300 ease-flow aria-checked:ring-[2.5px] aria-checked:ring-ink disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet"

  return (
    <div className="grid gap-4">
      <div role="radiogroup" aria-label="Brand colour" aria-disabled={!canBrand || undefined} className="flex flex-wrap gap-2">
        <button
          type="button"
          role="radio"
          aria-checked={selected === null}
          aria-label="None"
          disabled={disabled}
          onClick={() => pick(null)}
          className={cn(swatch, "grid place-items-center bg-surface-2 text-muted-foreground")}
        >
          <BanIcon strokeWidth={1.8} aria-hidden="true" className="size-4" />
        </button>
        {BRAND_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={selected === color}
            aria-label={brandColorLabel(color)}
            disabled={disabled}
            onClick={() => pick(color)}
            className={swatch}
            style={{ backgroundColor: brandColorVar(color) }}
          />
        ))}
      </div>
      <div className="grid gap-1.5">
        <div
          data-testid="brand-preview"
          className={cn(
            "flex items-center gap-3 rounded-row p-4",
            selected ? (DARK.has(selected) ? "text-background" : "text-ink") : "bg-surface-2 text-ink",
          )}
          style={selected ? { backgroundColor: brandColorVar(selected) } : undefined}
        >
          <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-input bg-background text-sm font-bold text-ink">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="size-full object-contain" />
            ) : (
              (workspaceName.trim()[0] ?? "?").toUpperCase()
            )}
          </span>
          <span className="grid min-w-0">
            <span className="truncate text-lg leading-6 font-bold">{workspaceName}</span>
            <span className="text-[13px] leading-5 opacity-90">Your client portal</span>
          </span>
        </div>
        <p className="text-xs leading-4 text-muted-foreground">Preview of the portal header. Used in your client portal.</p>
      </div>
    </div>
  )
}
