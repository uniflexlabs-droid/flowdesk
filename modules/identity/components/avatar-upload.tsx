"use client"

import { useId, useRef, useState } from "react"
import { UploadIcon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/flowdesk/confirm-dialog"
import { SAVE_FAILED_MESSAGE } from "@/components/flowdesk/form-errors"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { uploadToSignedUrl } from "@/lib/signed-upload"

import { AVATAR_TYPES, initials } from "../domain/account"
import { avatarUploadSchema } from "../schemas"
import type { AccountActions } from "./account-types"

// Profile photo (U12e, prototype Settings › Profile): a 72px avatar, Upload or
// Change, and Remove. Saves on its own. As with the logo, the file goes from
// the browser straight to Storage through a one-time signed URL, with progress;
// nothing changes until saveAvatar succeeds.

const UPLOAD_FAILED = "Upload failed. Try again."

type State =
  | { status: "idle" }
  | { status: "uploading"; percent: number }
  | { status: "failed"; message: string; retry: File | null }

export function AvatarUpload({
  avatarUrl,
  fullName,
  email,
  actions,
  upload = uploadToSignedUrl,
}: {
  avatarUrl: string | null
  fullName: string | null
  email: string | null
  actions: Pick<AccountActions, "createAvatarUpload" | "saveAvatar" | "removeAvatar">
  /** For tests. */
  upload?: typeof uploadToSignedUrl
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<State>({ status: "idle" })
  const busy = state.status === "uploading"

  async function send(file: File) {
    const checked = avatarUploadSchema.safeParse({ contentType: file.type, size: file.size })
    if (!checked.success) {
      setState({ status: "failed", message: checked.error.issues[0]?.message ?? UPLOAD_FAILED, retry: null })
      return
    }
    const fail = (message: string) => setState({ status: "failed", message, retry: file })
    setState({ status: "uploading", percent: 0 })
    try {
      const signed = await actions.createAvatarUpload(checked.data)
      if (!signed.ok) {
        fail(signed.error.message)
        return
      }
      const uploaded = await upload(signed.data, file, (percent) => setState({ status: "uploading", percent }))
      if (!uploaded) {
        fail(UPLOAD_FAILED)
        return
      }
      const saved = await actions.saveAvatar({ path: signed.data.path })
      if (!saved.ok) {
        fail(saved.error.message)
        return
      }
      setState({ status: "idle" })
      toast.success("Photo saved.")
    } catch {
      fail(UPLOAD_FAILED)
    }
  }

  async function remove() {
    const result = await actions.removeAvatar()
    if (!result.ok) {
      toast.error(result.error.message || SAVE_FAILED_MESSAGE)
      throw new Error("remove failed")
    }
    toast.success("Photo removed.")
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar className="size-18 ring-0" aria-hidden="true">
        {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
        <AvatarFallback className="text-xl">{initials(fullName, email)}</AvatarFallback>
      </Avatar>
      <div className="grid min-w-0 flex-[1_1_14rem] gap-1.5">
        <p className="text-sm leading-5 font-semibold text-ink">Profile photo</p>
        <p id={`${id}-hint`} className="text-xs leading-4 text-muted-foreground">
          PNG, JPEG or WebP, up to 1 MB. Shown on your avatar to your team and clients.
        </p>
        {state.status === "uploading" ? (
          <Progress value={state.percent} aria-label="Uploading photo" className="mt-1 max-w-60" />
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
            accept={Object.keys(AVATAR_TYPES).join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-label="Photo file"
            aria-describedby={`${id}-hint`}
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ""
              if (file) void send(file)
            }}
          />
          <Button type="button" variant="outline" size="sm" loading={busy} onClick={() => input.current?.click()}>
            <UploadIcon strokeWidth={1.8} aria-hidden="true" />
            {avatarUrl ? "Change photo" : "Upload photo"}
          </Button>
          {state.status === "failed" && state.retry ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => state.retry && void send(state.retry)}>
              Try again
            </Button>
          ) : null}
          {avatarUrl && !busy ? (
            <ConfirmDialog
              trigger={
                <Button type="button" variant="ghost" size="sm">
                  Remove
                </Button>
              }
              title="Remove your photo?"
              description="Your avatar shows your initials instead."
              confirmLabel="Remove photo"
              destructive
              onConfirm={remove}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}
