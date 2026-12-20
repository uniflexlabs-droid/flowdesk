"use client"

import { useId, useState } from "react"
import { AlertDialog } from "@base-ui/react/alert-dialog"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

// ConfirmDialog (mvp-plan §4.2): asks before a destructive or irreversible
// action. Role alertdialog, styled like Dialog. Focus is trapped and returns
// to the trigger on close.
// - confirmText: type-to-confirm. The confirm button stays disabled until the
//   typed text matches exactly.
// - onConfirm may be async: the button shows progress and the dialog stays
//   open until it resolves. If it throws, the dialog stays open so the caller's
//   error (a toast or banner) can be read and the action tried again.
// - open / onOpenChange: controlled, for a dialog opened from a menu item.
//   Leave out `trigger` then.

export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  confirmText,
  onConfirm,
  open: openProp,
  onOpenChange,
}: {
  /** The element that opens the dialog, e.g. <Button variant="outline" />. Its children are its label. */
  trigger?: React.ReactElement
  title: string
  description: React.ReactNode
  confirmLabel: string
  cancelLabel?: string
  destructive?: boolean
  /** Text the user must type to enable the confirm button, e.g. the client's name. */
  confirmText?: string
  onConfirm: () => void | Promise<void>
  /** Controlled open state; the dialog then needs no trigger. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  function setOpen(next: boolean) {
    setOpenState(next)
    onOpenChange?.(next)
  }
  const [typed, setTyped] = useState("")
  const [busy, setBusy] = useState(false)
  const inputId = useId()

  const matches = confirmText === undefined || typed === confirmText

  function handleOpenChange(next: boolean) {
    if (busy) return
    setOpen(next)
    if (!next) setTyped("")
  }

  async function handleConfirm() {
    if (!matches || busy) return
    setBusy(true)
    try {
      await onConfirm()
      setOpen(false)
      setTyped("")
    } catch {
      // Stay open; the caller reports the error.
    } finally {
      setBusy(false)
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={handleOpenChange}>
      {trigger ? <AlertDialog.Trigger data-slot="confirm-dialog-trigger" render={trigger} /> : null}
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 isolate z-50 bg-black/40 duration-300 ease-flow data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <AlertDialog.Popup
          data-slot="confirm-dialog"
          className="fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-5 rounded-panel border border-line bg-popover p-6 text-sm text-body duration-300 ease-flow outline-none sm:max-w-md data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
        >
          <div className="flex flex-col gap-2">
            <AlertDialog.Title className="text-lg leading-6 font-bold tracking-[-0.03em] text-balance text-ink">
              {title}
            </AlertDialog.Title>
            <AlertDialog.Description className="text-sm leading-5 text-muted-foreground">
              {description}
            </AlertDialog.Description>
          </div>

          {confirmText !== undefined ? (
            <form
              className="grid gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                void handleConfirm()
              }}
            >
              <Label htmlFor={inputId}>
                Type <span className="num font-semibold text-ink">{confirmText}</span> to confirm
              </Label>
              <Input
                id={inputId}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                readOnly={busy}
              />
            </form>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <AlertDialog.Close render={<Button variant="ghost" disabled={busy} />}>{cancelLabel}</AlertDialog.Close>
            <Button
              variant={destructive ? "destructive" : "default"}
              disabled={!matches}
              loading={busy}
              onClick={() => void handleConfirm()}
            >
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
