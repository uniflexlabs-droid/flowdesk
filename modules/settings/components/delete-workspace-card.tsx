"use client"

import { useId, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import type { DataActions } from "./settings-types"

const DELETE_FAILED_MESSAGE = "We couldn’t delete the workspace. Check your connection and try again."

// Settings › Data and privacy, the danger card (prototype `.danger`, U12d).
// Type the workspace name to enable the button; the server checks it again.

export function DeleteWorkspaceCard({
  workspaceName,
  deleteWorkspace,
}: {
  workspaceName: string
  deleteWorkspace: DataActions["deleteWorkspace"]
}) {
  const id = useId()
  const router = useRouter()
  const [typed, setTyped] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const matches = typed.trim() === workspaceName.trim()

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!matches || pending) return
    setPending(true)
    setError(null)
    const result = await deleteWorkspace({ confirmName: typed }).catch(() => null)
    if (result?.ok) {
      toast.success("Workspace deleted.")
      router.replace(result.data.path)
      return
    }
    setPending(false)
    const fieldError = result && !result.ok ? result.error.fieldErrors?.confirmName?.[0] : undefined
    if (fieldError) setError(fieldError)
    else toast.error((result && !result.ok && result.error.message) || DELETE_FAILED_MESSAGE)
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="grid gap-3 rounded-card border-[1.5px] border-coral bg-card p-5"
    >
      <h2 id={`${id}-title`} className="text-base leading-6 font-bold tracking-[-0.03em] text-bad-ink">
        Delete this workspace
      </h2>
      <p className="text-sm leading-5 text-body">
        Removes {workspaceName} with all its clients, invoices and files after 30 days. Nobody can open it in the
        meantime, clients included.
      </p>
      <p className="text-sm leading-5 text-body">
        GST law asks you to keep invoices and accounts for six years after the year’s annual return. Keep your own
        copies before you delete.
      </p>
      <form onSubmit={submit} className="grid gap-3" noValidate>
        <div className="grid max-w-md gap-2">
          <Label htmlFor={`${id}-confirm`}>
            <span>
              Type <strong className="font-semibold text-ink">{workspaceName}</strong> to confirm
            </span>
          </Label>
          <Input
            id={`${id}-confirm`}
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value)
              setError(null)
            }}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
          {error ? (
            <p id={`${id}-error`} className="text-xs leading-4 text-bad-ink">
              {error}
            </p>
          ) : null}
        </div>
        <div>
          <Button type="submit" variant="destructive" disabled={!matches || pending} loading={pending}>
            Delete workspace
          </Button>
        </div>
      </form>
    </section>
  )
}
