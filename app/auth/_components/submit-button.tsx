"use client"

import { ArrowRightIcon, Loader2Icon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"

/**
 * Full-width lg submit button. While pending it is disabled (blocks double
 * submits), shows a spinner and swaps to the pending label ("Signing in…").
 */
export function SubmitButton({
  pending,
  label,
  pendingLabel,
  variant = "default",
  arrow = false,
  type = "submit",
  onClick,
  className,
}: {
  pending: boolean
  label: string
  pendingLabel: string
  variant?: "default" | "outline"
  arrow?: boolean
  type?: "submit" | "button"
  onClick?: () => void
  className?: string
}) {
  return (
    <Button
      type={type}
      size="lg"
      variant={variant}
      disabled={pending}
      onClick={onClick}
      className={cn("w-full", className)}
    >
      {pending ? (
        <>
          <Loader2Icon strokeWidth={1.8} className="animate-spin" aria-hidden="true" />
          {pendingLabel}
        </>
      ) : (
        <>
          {label}
          {arrow ? <ArrowRightIcon strokeWidth={1.8} aria-hidden="true" /> : null}
        </>
      )}
    </Button>
  )
}
