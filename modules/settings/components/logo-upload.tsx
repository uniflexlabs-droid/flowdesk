"use client"

import { useId, useRef, useState } from "react"
import { ImageIcon, UploadIcon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/flowdesk/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { publicEnv } from "@/lib/env"

import { LOGO_TYPES } from "../domain/branding"
import { logoUploadSchema } from "../schemas"
import { SAVE_FAILED_MESSAGE, type LogoUpload as SignedUpload, type WorkspaceActions } from "./settings-types"

// Logo (mvp-plan U12, prototype `.imgup`): a 72px preview, Upload or Change,
// and Remove. Saves on its own. The file goes from the browser straight to
// Storage through a one-time signed URL (no app server in between), with
// XMLHttpRequest for progress; nothing changes until saveLogo succeeds.

const UPLOAD_FAILED = "Upload failed. Try again."

type State =
  | { status: "idle" }
  | { status: "uploading"; percent: number }
  /** `retry`: the file to send again, when sending it again could work. */
  | { status: "failed"; message: string; retry: File | null }

/** PUTs the file the way supabase-js uploadToSignedUrl does, reporting progress. */
export function uploadToSignedUrl(
  upload: SignedUpload,
  file: File,
  onProgress: (percent: number) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    const body = new FormData()
    body.append("cacheControl", "3600")
    body.append("", file)
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", upload.signedUrl)
    xhr.setRequestHeader("x-upsert", "false")
    xhr.setRequestHeader("apikey", publicEnv().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300)
    xhr.onerror = () => resolve(false)
    xhr.onabort = () => resolve(false)
    xhr.send(body)
  })
}

export function LogoUpload({
  logoUrl,
  actions,
  upload = uploadToSignedUrl,
}: {
  logoUrl: string | null
  actions: Pick<WorkspaceActions, "createLogoUpload" | "saveLogo" | "removeLogo">
  /** For tests. */
  upload?: typeof uploadToSignedUrl
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<State>({ status: "idle" })
  const busy = state.status === "uploading"

  async function send(file: File) {
    const checked = logoUploadSchema.safeParse({ contentType: file.type, size: file.size })
    if (!checked.success) {
      setState({ status: "failed", message: checked.error.issues[0]?.message ?? UPLOAD_FAILED, retry: null })
      return
    }
    const fail = (message: string) => setState({ status: "failed", message, retry: file })
    setState({ status: "uploading", percent: 0 })
    try {
      const signed = await actions.createLogoUpload(checked.data)
      if (!signed.ok) {
        fail(signed.error.message)
        return
      }
      const uploaded = await upload(signed.data, file, (percent) => setState({ status: "uploading", percent }))
      if (!uploaded) {
        fail(UPLOAD_FAILED)
        return
      }
      const saved = await actions.saveLogo({ path: signed.data.path })
      if (!saved.ok) {
        fail(saved.error.message)
        return
      }
      setState({ status: "idle" })
      toast.success("Logo saved.")
    } catch {
      fail(UPLOAD_FAILED)
    }
  }

  async function remove() {
    const result = await actions.removeLogo()
    if (!result.ok) {
      toast.error(result.error.message || SAVE_FAILED_MESSAGE)
      throw new Error("remove failed")
    }
    toast.success("Logo removed.")
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="grid size-18 shrink-0 place-items-center overflow-hidden rounded-row bg-surface-2 text-dim ring-1 ring-line ring-inset">
        {logoUrl ? (
          // A public Storage URL; next/image would need the host in next.config.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="Your logo" className="size-full object-contain" />
        ) : (
          <ImageIcon strokeWidth={1.8} aria-hidden="true" className="size-6.5" />
        )}
      </span>
      <div className="grid min-w-0 flex-[1_1_14rem] gap-1.5">
        <p className="text-sm leading-5 font-semibold text-ink">Logo</p>
        <p id={`${id}-hint`} className="text-xs leading-4 text-muted-foreground">
          PNG, JPEG or WebP, up to 2 MB. A square logo on a plain background works best.
        </p>
        {state.status === "uploading" ? (
          <Progress value={state.percent} aria-label="Uploading logo" className="mt-1 max-w-60" />
        ) : null}
        {state.status === "failed" ? (
          <p role="alert" className="text-xs leading-4 text-bad-ink">
            {state.message}
          </p>
        ) : null}
        <div className="mt-1 flex flex-wrap gap-2">
          <input
            ref={input}
            id={`${id}-file`}
            type="file"
            accept={Object.keys(LOGO_TYPES).join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-label="Logo file"
            aria-describedby={`${id}-hint`}
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ""
              if (file) void send(file)
            }}
          />
          <Button type="button" variant="outline" size="sm" loading={busy} onClick={() => input.current?.click()}>
            <UploadIcon strokeWidth={1.8} aria-hidden="true" />
            {logoUrl ? "Change logo" : "Upload logo"}
          </Button>
          {state.status === "failed" && state.retry ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => state.retry && void send(state.retry)}>
              Try again
            </Button>
          ) : null}
          {logoUrl && !busy ? (
            <ConfirmDialog
              trigger={
                <Button type="button" variant="ghost" size="sm">
                  Remove
                </Button>
              }
              title="Remove your logo?"
              description="Your documents and client portal show your workspace name instead."
              confirmLabel="Remove logo"
              destructive
              onConfirm={remove}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}
