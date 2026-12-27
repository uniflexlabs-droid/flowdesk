import { publicEnv } from "@/lib/env"

// Browser upload to a Storage signed upload URL with progress (logos U12a,
// avatars U12e). The file goes straight to Storage, never through the app
// server. Moved from modules/settings/components/logo-upload.tsx in U12e.

export type SignedUpload = { path: string; token: string; signedUrl: string }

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
