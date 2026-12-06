"use client"

import { useEffect } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { NOTICES, isNoticeKey, noticeTone } from "@/lib/auth/notices"

/**
 * Shows the toast for ?notice=<key> once, then removes the parameter so a
 * refresh or a shared link does not show it again. Sonner's toast id dedupes
 * the double effect run in development. Mount inside <Suspense>.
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
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [notice, pathname, router, searchParams])

  return null
}
