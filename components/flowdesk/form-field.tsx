"use client"

// Form field (DESIGN.md 1.4): visible label, input, then the hint or the error.
// Shared by the auth pages and module forms (moved from app/auth in U12b).

import { useId } from "react"
import { get, type FieldValues, type Path, type UseFormReturn } from "react-hook-form"
import { cn } from "cn"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export type FormFieldProps<TValues extends FieldValues> = {
  form: UseFormReturn<TValues>
  name: Path<TValues>
  label: string
  /** Rendered at the right end of the label row, e.g. "Forgot password?". */
  labelAside?: React.ReactNode
  hint?: React.ReactNode
  readOnly?: boolean
  className?: string
  /** On the input itself, e.g. `num` for codes shown in mono. */
  inputClassName?: string
} & Pick<
  React.ComponentProps<"input">,
  "type" | "autoComplete" | "inputMode" | "placeholder" | "autoCapitalize" | "spellCheck" | "autoFocus" | "maxLength" | "step"
>

/** Visible label, input, then the hint or the error (12px bad-ink) under it. */
export function FormField<TValues extends FieldValues>({
  form,
  name,
  label,
  labelAside,
  hint,
  readOnly,
  className,
  inputClassName,
  ...inputProps
}: FormFieldProps<TValues>) {
  const id = useId()
  // By path, so nested names like `prefixes.invoice` find their error.
  const error: unknown = (get(form.formState.errors, name) as { message?: unknown } | undefined)?.message
  const message = typeof error === "string" ? error : undefined
  const describedBy = message ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className={cn("grid gap-2", className)}>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        {labelAside}
      </div>
      <Input
        id={id}
        readOnly={readOnly}
        className={inputClassName}
        aria-invalid={message ? true : undefined}
        aria-describedby={describedBy}
        {...inputProps}
        {...form.register(name)}
      />
      <FieldMessage id={id} error={message} hint={hint} />
    </div>
  )
}

export function FieldMessage({
  id,
  error,
  hint,
}: {
  id: string
  error?: string
  hint?: React.ReactNode
}) {
  if (error) {
    return (
      <p id={`${id}-error`} className="text-xs leading-4 text-bad-ink">
        {error}
      </p>
    )
  }
  if (hint) {
    return (
      <p id={`${id}-hint`} className="text-xs leading-4 text-muted-foreground">
        {hint}
      </p>
    )
  }
  return null
}
