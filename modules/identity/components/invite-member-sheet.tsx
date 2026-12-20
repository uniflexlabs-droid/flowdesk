"use client"

import { useId, useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon, UserPlusIcon } from "lucide-react"
import { useController, useForm, type Path } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

import { invitableRoles, type InviteRole } from "../domain/invitations"
import { inviteMemberSchema, type InviteMember, type InviteMemberInput } from "../schemas"
import { ACCESS_DESCRIPTIONS, type TeamActions, type TeamViewer } from "./team-types"

// Invite a member (PG-02 §5.1, §13): Name, Work email, Job title, Access.
// Only the Owner sees the Admin choice (SI-D-05); the database refuses it from
// anyone else whatever the form sends.

const ACCESS_LABELS: Record<InviteRole, string> = { member: "Member", admin: "Admin" }

type FieldName = Path<InviteMemberInput>

export function InviteMemberSheet({
  viewer,
  invite,
  defaultOpen = false,
}: {
  viewer: TeamViewer
  invite: TeamActions["invite"]
  /** Open on arrival (the account menu's "Invite members"). */
  defaultOpen?: boolean
}) {
  const id = useId()
  const [open, setOpen] = useState(defaultOpen)
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const roles = invitableRoles(viewer.role)

  const form = useForm<InviteMemberInput, unknown, InviteMember>({
    resolver: zodResolver(inviteMemberSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { name: "", email: "", jobTitle: "", role: "member" },
  })
  const access = useController({ control: form.control, name: "role" })

  function reset() {
    form.reset()
    setFormError(null)
  }

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      try {
        const result = await invite(values)
        if (result.ok) {
          toast.success(
            result.data.resent ? `Invite sent again to ${values.email}.` : `Invite sent to ${values.email}.`,
          )
          setOpen(false)
          reset()
          return
        }
        const { code, message, fieldErrors } = result.error
        if (code === "EXTERNAL") {
          // Saved without the email: the row is in the list, where Resend and
          // Copy new link can reach them.
          toast.error(`Invite saved, but we couldn't email ${values.email}. Use Resend or Copy new link.`)
          setOpen(false)
          reset()
          return
        }
        if (code === "CONFLICT") {
          form.setError("email", { type: "server", message }, { shouldFocus: true })
          return
        }
        const fields = Object.entries(fieldErrors ?? {})
        if (fields.length > 0) {
          fields.forEach(([name, messages], index) => {
            form.setError(name as FieldName, { type: "server", message: messages[0] }, { shouldFocus: index === 0 })
          })
          return
        }
        setFormError(message)
      } catch {
        setFormError("We couldn't send the invite. Check your connection and try again.")
      }
    })
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (pending) return
        setOpen(next)
        if (!next) reset()
      }}
    >
      <SheetTrigger render={<Button />}>
        <UserPlusIcon strokeWidth={1.8} aria-hidden="true" />
        Invite member
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Invite a member</SheetTitle>
          <SheetDescription>They get an email with a link to join. The link works for 7 days.</SheetDescription>
        </SheetHeader>
        <form id={`${id}-form`} noValidate onSubmit={onSubmit} aria-busy={pending} className="grid gap-5 px-6">
          {formError ? (
            <Alert tone="error" role="alert">
              <CircleAlertIcon strokeWidth={1.8} aria-hidden="true" />
              <AlertDescription>
                <p>{formError}</p>
              </AlertDescription>
            </Alert>
          ) : null}
          <TextField form={form} name="name" label="Name" placeholder="Sana Shaikh" autoComplete="off" readOnly={pending} />
          <TextField
            form={form}
            name="email"
            label="Work email"
            type="email"
            inputMode="email"
            placeholder="sana@studio.in"
            autoComplete="off"
            readOnly={pending}
          />
          <TextField
            form={form}
            name="jobTitle"
            label="Job title (optional)"
            placeholder="Designer"
            hint="Shown on their profile. It doesn't change their access."
            autoComplete="off"
            readOnly={pending}
          />
          {roles.length > 1 ? (
            <fieldset className="grid gap-3">
              <legend className="mb-2 text-xs leading-4 font-semibold tracking-[0.02em] text-muted-foreground">
                Access
              </legend>
              <RadioGroup
                value={access.field.value ?? "member"}
                onValueChange={(value) => access.field.onChange(value as InviteRole)}
                disabled={pending}
                aria-label="Access"
              >
                {roles
                  .slice()
                  .reverse()
                  .map((role) => (
                    <label key={role} className="flex cursor-pointer items-start gap-3">
                      <RadioGroupItem value={role} aria-describedby={`${id}-${role}-desc`} className="mt-0.5" />
                      <span className="grid gap-0.5">
                        <span className="text-sm leading-5 font-semibold text-ink">{ACCESS_LABELS[role]}</span>
                        <span id={`${id}-${role}-desc`} className="text-xs leading-4 text-muted-foreground">
                          {ACCESS_DESCRIPTIONS[role]}
                        </span>
                      </span>
                    </label>
                  ))}
              </RadioGroup>
            </fieldset>
          ) : (
            <p className="text-xs leading-4 text-muted-foreground">
              They join as a Member. Only the owner can invite an Admin.
            </p>
          )}
        </form>
        <SheetFooter>
          <Button variant="ghost" type="button" disabled={pending} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} loading={pending}>
            Send invite
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

function TextField({
  form,
  name,
  label,
  hint,
  ...inputProps
}: {
  form: ReturnType<typeof useForm<InviteMemberInput, unknown, InviteMember>>
  name: "name" | "email" | "jobTitle"
  label: string
  hint?: string
} & Pick<React.ComponentProps<"input">, "type" | "inputMode" | "placeholder" | "autoComplete" | "readOnly">) {
  const id = useId()
  const error = form.formState.errors[name]?.message
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...inputProps}
        {...form.register(name)}
      />
      {error ? (
        <p id={`${id}-error`} className="text-xs leading-4 text-bad-ink">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs leading-4 text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
