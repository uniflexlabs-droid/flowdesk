"use client"

import { useId, useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { FormField } from "@/components/flowdesk/form-field"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

import { handleSchema, type HandleInput } from "../schemas"
import { SectionCard } from "@/components/flowdesk/section-card"
import { SAVE_FAILED_MESSAGE, applyServerErrors, type WorkspaceActions } from "./settings-types"

// The workspace link (ST-04, U12-AC-02): the address in mono and "Change",
// which opens a dialog. After a change the page moves to the new address;
// old links keep working (lib/auth/handle-path.ts).

export function WorkspaceLink({
  handle,
  siteUrl,
  change,
}: {
  handle: string
  /** NEXT_PUBLIC_SITE_URL without a trailing slash, or "" to show the path only. */
  siteUrl: string
  change: WorkspaceActions["changeHandle"]
}) {
  const id = useId()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const form = useForm<HandleInput>({
    resolver: zodResolver(handleSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { handle },
  })

  function reset() {
    form.reset({ handle })
    setFormError(null)
  }

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    if (values.handle === handle) {
      setOpen(false)
      return
    }
    startTransition(async () => {
      try {
        const result = await change(values)
        if (result.ok) {
          toast.success("Workspace link changed.")
          setOpen(false)
          router.replace(`/w/${encodeURIComponent(result.data.handle)}/settings/workspace`)
          return
        }
        if (result.error.code === "CONFLICT" || result.error.code === "VALIDATION") {
          form.setError(
            "handle",
            { type: "server", message: result.error.message ?? "This handle is taken" },
            { shouldFocus: true },
          )
          return
        }
        setFormError(applyServerErrors(form, result, ["handle"]))
      } catch {
        setFormError(SAVE_FAILED_MESSAGE)
      }
    })
  })

  return (
    <SectionCard title="Workspace link" description="The address of your workspace and your client portal.">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="num min-w-0 text-sm leading-5 break-all text-ink" data-testid="workspace-address">
          {siteUrl}/w/{handle}
        </p>
        <Dialog
          open={open}
          onOpenChange={(next) => {
            if (pending) return
            setOpen(next)
            if (!next) reset()
          }}
        >
          <DialogTrigger render={<Button variant="outline" size="sm" />}>Change</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Change workspace link</DialogTitle>
              <DialogDescription>
                Old links keep working and send people to the new address. Your old handle stays reserved for
                this workspace.
              </DialogDescription>
            </DialogHeader>
            <form id={`${id}-form`} noValidate onSubmit={onSubmit} aria-busy={pending} className="grid gap-4">
              {formError ? (
                <Alert tone="error" role="alert">
                  <CircleAlertIcon strokeWidth={1.8} aria-hidden="true" />
                  <AlertDescription>
                    <p>{formError}</p>
                  </AlertDescription>
                </Alert>
              ) : null}
              <FormField
                form={form}
                name="handle"
                label="Handle"
                hint="3 to 40 lowercase letters, numbers and single hyphens."
                inputClassName="num"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                readOnly={pending}
              />
            </form>
            <DialogFooter>
              <Button variant="ghost" type="button" disabled={pending} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form={`${id}-form`} loading={pending}>
                Change link
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </SectionCard>
  )
}
