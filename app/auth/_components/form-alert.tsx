"use client"

import { useEffect, useRef } from "react"
import { CircleAlertIcon, CircleCheckIcon, InfoIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"

const ICONS = { error: CircleAlertIcon, success: CircleCheckIcon, info: InfoIcon } as const

/**
 * Inline banner at the top of an auth card. role="alert" so screen readers
 * announce it, and it takes focus when it appears (or its text changes) so
 * keyboard users land on the explanation.
 */
export function FormAlert({
  tone = "error",
  message,
  children,
  autoFocus = true,
}: {
  tone?: "error" | "success" | "info"
  message: string
  children?: React.ReactNode
  autoFocus?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const Icon = ICONS[tone]

  useEffect(() => {
    if (autoFocus) ref.current?.focus()
  }, [message, autoFocus])

  return (
    <Alert ref={ref} tone={tone} role="alert" tabIndex={-1} className="outline-none">
      <Icon strokeWidth={1.8} aria-hidden="true" />
      <AlertDescription>
        <p>{message}</p>
        {children}
      </AlertDescription>
    </Alert>
  )
}
