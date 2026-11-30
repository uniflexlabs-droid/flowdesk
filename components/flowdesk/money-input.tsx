"use client"

import * as React from "react"

import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import {
  formatINR,
  formatINRInput,
  MAX_LINE_PAISE,
  parseINR,
  type ParseINRError,
  type Paise,
} from "@/lib/money"

// MoneyInput (mvp-plan U03, U03-AC-04): an amount field whose value is paise
// as a bigint, or null while the text isn't a valid amount. It never produces
// a float: every keystroke and paste goes through lib/money's parseINR, which
// reads the digits as text. The text stays as typed and is regrouped Indian
// style (1,23,456.50) on blur. Works as a react-hook-form Controller field.

export function moneyInputErrorMessage(error: ParseINRError, max: Paise = MAX_LINE_PAISE): string {
  switch (error) {
    case "empty":
      return "Enter an amount"
    case "invalid":
      return "Enter an amount like 1,250.50"
    case "too_many_decimals":
      return "Use at most 2 decimal places"
    case "negative":
      return "Amount can't be negative"
    case "too_large":
      return `Amount can't be more than ${formatINR(max)}`
  }
}

type MoneyInputProps = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "inputMode" | "max"
> & {
  value: Paise | null
  onChange: (paise: Paise | null) => void
  /** Called with the parse error, or null once the text is valid or empty. */
  onError?: (error: ParseINRError | null) => void
  allowNegative?: boolean
  /** Largest amount allowed, in paise. Defaults to ₹10 crore, the line limit. */
  max?: Paise
}

function textFor(value: Paise | null) {
  return value === null ? "" : formatINRInput(value)
}

export function MoneyInput({
  value,
  onChange,
  onError,
  onBlur,
  allowNegative = false,
  max = MAX_LINE_PAISE,
  className,
  disabled,
  id,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  ...props
}: MoneyInputProps) {
  const fallbackId = React.useId()
  const inputId = id ?? fallbackId
  const errorId = `${inputId}-money-error`

  const [text, setText] = React.useState(() => textFor(value))
  const [error, setError] = React.useState<ParseINRError | null>(null)
  const [touched, setTouched] = React.useState(false)
  // The value this field last reported or was given. A different value coming
  // in from outside (a form reset) replaces the text.
  const [known, setKnown] = React.useState<Paise | null>(value)
  if (value !== known) {
    setKnown(value)
    setText(textFor(value))
    setError(null)
  }

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.value
    setText(next)
    const result = parseINR(next, { allowNegative, max })
    const paise = result.ok ? result.paise : null
    const nextError = result.ok || result.error === "empty" ? null : result.error
    setKnown(paise)
    setError(nextError)
    onChange(paise)
    onError?.(nextError)
  }

  function handleBlur(event: React.FocusEvent<HTMLInputElement>) {
    setTouched(true)
    const result = parseINR(text, { allowNegative, max })
    if (result.ok) setText(formatINRInput(result.paise))
    onBlur?.(event)
  }

  // "Not a number yet" waits for blur, so typing "-" or "1." isn't flagged;
  // the other errors can't be fixed by typing on, so they show at once.
  const showError = error !== null && (touched || error !== "invalid")
  const describedBy = [ariaDescribedBy, showError ? errorId : null].filter(Boolean).join(" ") || undefined

  return (
    <div className="grid gap-1.5">
      <InputGroup className={className}>
        <InputGroupAddon aria-hidden="true">₹</InputGroupAddon>
        <InputGroupInput
          {...props}
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className="num"
          disabled={disabled}
          value={text}
          onChange={handleChange}
          onBlur={handleBlur}
          aria-invalid={showError || ariaInvalid === true || ariaInvalid === "true" ? true : undefined}
          aria-describedby={describedBy}
        />
      </InputGroup>
      {showError ? (
        <p id={errorId} className="text-xs text-bad-ink">
          {moneyInputErrorMessage(error, max)}
        </p>
      ) : null}
    </div>
  )
}
