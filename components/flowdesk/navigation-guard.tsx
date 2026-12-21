"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { ConfirmDialog } from "@/components/flowdesk/confirm-dialog"

// Unsaved-changes guard (mvp-plan U12 States). Render it inside a form with
// `when={isDirty}`. While the form is dirty:
// - reloading or closing the tab asks the browser's own "Leave site?";
// - a click on any same-site link is stopped before Next's <Link> sees it
//   (a capture listener on the document runs before React's root listener),
//   and "Leave without saving?" asks first. Leave navigates with the router.
// The browser's back button isn't caught: Next has no API for it. With
// cacheComponents the page stays in an Activity, so going back usually keeps
// the edits anyway.

/** The same-site path a click would open, or null when the guard should let it be. */
export function guardedHref(event: MouseEvent, origin: string, current: string): string | null {
  if (event.defaultPrevented || event.button !== 0) return null
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null
  const target = event.target
  if (!(target instanceof Element)) return null
  const anchor = target.closest("a[href]")
  if (!(anchor instanceof HTMLAnchorElement)) return null
  if (anchor.target && anchor.target !== "_self") return null
  if (anchor.hasAttribute("download")) return null

  const url = new URL(anchor.href, origin)
  if (url.origin !== origin) return null
  const next = `${url.pathname}${url.search}`
  // A link to this same page (or a hash on it) loses nothing.
  if (next === current) return null
  return `${next}${url.hash}`
}

export function UnsavedChangesGuard({ when }: { when: boolean }) {
  const router = useRouter()
  const [pending, setPending] = useState<string | null>(null)
  const leaving = useRef(false)

  useEffect(() => {
    if (!when) return
    // Back on a page kept in an Activity: guard again.
    leaving.current = false

    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (leaving.current) return
      event.preventDefault()
    }

    function onClick(event: MouseEvent) {
      if (leaving.current) return
      const href = guardedHref(event, window.location.origin, `${window.location.pathname}${window.location.search}`)
      if (!href) return
      event.preventDefault()
      // Only one guard asks, and the link's own handlers never run.
      event.stopImmediatePropagation()
      setPending(href)
    }

    window.addEventListener("beforeunload", onBeforeUnload)
    document.addEventListener("click", onClick, true)
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload)
      document.removeEventListener("click", onClick, true)
    }
  }, [when])

  return (
    <ConfirmDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) setPending(null)
      }}
      title="Leave without saving?"
      description="Your changes on this page will be lost."
      cancelLabel="Stay"
      confirmLabel="Leave"
      destructive
      onConfirm={() => {
        if (!pending) return
        leaving.current = true
        router.push(pending)
      }}
    />
  )
}
