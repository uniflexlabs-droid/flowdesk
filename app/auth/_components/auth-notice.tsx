"use client"

import { useEffect } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { NOTICES, isNoticeKey, noticeTone } from "@/lib/auth/notices"

/**
 * Shows the toast for ?notice=<key> once, then removes the parameter so a
 * refresh or a shared link does not show it again. Sonner's toast id dedupes
 * the double effect run in development. Mount inside <Suspense>.
 *
 * Removing the parameter is a router update, and a router update while the
 * page still streams makes React render every boundary whose content is still
 * waiting to be revealed on the client, next to the server's hidden copy
 * (Q-11). So it waits until the stream has settled.
 */
export function AuthNotice() {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const notice = searchParams.get("notice")

  useEffect(() => {
    if (!notice) return
    if (isNoticeKey(notice)) {
      const show = noticeTone(notice) === "info" ? toast.info : toast.success
      show(NOTICES[notice], { id: `notice-${notice}` })
    }

    const rest = new URLSearchParams(searchParams.toString())
    rest.delete("notice")
    const query = rest.toString()
    return afterStreamSettles(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }))
  }, [notice, pathname, router, searchParams])

  return null
}

const SETTLE_LIMIT_MS = 5000

/**
 * Runs `run` once the page's HTML has fully arrived and React has revealed
 * every streamed section: React parks each one in a hidden `<div id="S:n">`
 * until it reveals it. Gives up waiting after a few seconds. Returns a cancel.
 */
function afterStreamSettles(run: () => void): () => void {
  const started = performance.now()
  let timer: ReturnType<typeof setTimeout> | undefined
  const check = () => {
    const settled =
      document.readyState === "complete" && !document.querySelector('body > div[hidden][id^="S:"]')
    if (settled || performance.now() - started > SETTLE_LIMIT_MS) run()
    else timer = setTimeout(check, 50)
  }
  check()
  return () => clearTimeout(timer)
}
