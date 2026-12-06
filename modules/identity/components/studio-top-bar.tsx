"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { MenuIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

import { navItemForPath } from "../domain/navigation"
import { useShell } from "./shell-context"

// The studio top bar (DESIGN.md 3): sticky, white at 86% with a blur, a line
// underneath. Breadcrumb "Workspace / Page" with the page in bold ink. Under
// 980px a menu button opens the navigation sheet. Search (U38), notifications
// (U37) and the page's primary action arrive with their units.

const BAR =
  "sticky top-[env(safe-area-inset-top)] z-20 flex min-h-15.5 items-center gap-3 border-b border-line bg-background/86 py-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] backdrop-blur-lg backdrop-saturate-160 sm:pr-[max(2rem,env(safe-area-inset-right))] sm:pl-8"

export function StudioTopBar({ handle, workspaceName }: { handle: string; workspaceName: string }) {
  const pathname = usePathname()
  const { setNavOpen } = useShell()
  const page = navItemForPath(pathname, handle)
  const root = `/w/${encodeURIComponent(handle)}`

  return (
    <header className={BAR}>
      <Button
        variant="outline"
        size="icon"
        className="min-[981px]:hidden"
        aria-label="Open navigation"
        onClick={() => setNavOpen(true)}
      >
        <MenuIcon strokeWidth={1.8} aria-hidden="true" />
      </Button>
      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex min-w-0 items-center gap-1.5 text-[13px] leading-5 whitespace-nowrap text-muted-foreground">
          <li className="min-w-0 truncate">
            {page ? (
              <Link href={root} className="hover:text-ink">
                {workspaceName}
              </Link>
            ) : (
              <span aria-current="page" className="font-semibold text-ink">
                {workspaceName}
              </span>
            )}
          </li>
          {page ? (
            <>
              <li aria-hidden="true">/</li>
              <li className="truncate font-semibold text-ink" aria-current="page">
                {page.label}
              </li>
            </>
          ) : null}
        </ol>
      </nav>
    </header>
  )
}

/** The bar's frame while the session loads. */
export function StudioTopBarSkeleton() {
  return <div aria-hidden="true" className={BAR} />
}
