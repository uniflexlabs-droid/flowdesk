"use client"

import { useId, useState } from "react"
import { EyeIcon, EyeOffIcon } from "lucide-react"
import type { FieldValues, Path, UseFormReturn } from "react-hook-form"
import { useWatch } from "react-hook-form"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { FieldMessage } from "@/components/flowdesk/form-field"

const RULE = "Use at least 8 characters with a letter and a number"

/**
 * Password input with a show/hide toggle and a caps lock warning. With
 * `showStrength`, the hint under the field tracks the password rule
 * (matching lib/auth/schemas newPassword) until it is met.
 */
export function PasswordField<TValues extends FieldValues>({
  form,
  name,
  label = "Password",
  labelAside,
  autoComplete,
  readOnly,
  showStrength = false,
}: {
  form: UseFormReturn<TValues>
  name: Path<TValues>
  label?: string
  labelAside?: React.ReactNode
  autoComplete: "current-password" | "new-password"
  readOnly?: boolean
  showStrength?: boolean
}) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const value = useWatch({ control: form.control, name }) as string | undefined

  const error = form.formState.errors[name]?.message
  const message = typeof error === "string" ? error : undefined

  const checkCaps = (event: React.KeyboardEvent<HTMLInputElement>) =>
    setCapsLock(event.getModifierState?.("CapsLock") ?? false)

  let hint: React.ReactNode
  if (capsLock) hint = "Caps lock is on"
  else if (showStrength) hint = strengthHint(value ?? "")

  const registered = form.register(name)
  const describedBy = message ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        {labelAside}
      </div>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          readOnly={readOnly}
          aria-invalid={message ? true : undefined}
          aria-describedby={describedBy}
          className="pr-12"
          onKeyDown={checkCaps}
          onKeyUp={checkCaps}
          {...registered}
          onBlur={(event) => {
            setCapsLock(false)
            return registered.onBlur(event)
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground hover:text-ink"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOffIcon strokeWidth={1.8} /> : <EyeIcon strokeWidth={1.8} />}
        </Button>
      </div>
      <FieldMessage id={id} error={message} hint={hint} />
    </div>
  )
}

function strengthHint(password: string): React.ReactNode {
  const ok =
    password.length >= 8 && password.length <= 72 && /\p{L}/u.test(password) && /\p{N}/u.test(password)
  if (!password) return RULE
  if (ok) return <span className="text-good-ink">Strong enough</span>
  return RULE
}
