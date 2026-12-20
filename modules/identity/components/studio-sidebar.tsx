"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "cn"

import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"

import { navItemForPath, type NavGroup } from "../domain/navigation"
import { AccountMenu, type AccountMenuProps } from "./account-menu"
import { NAV_ICONS } from "./nav-icons"
import { useShell } from "./shell-context"

// The studio sidebar (mvp-plan §4.4, DESIGN.md 3): 248px, surface-side, brand
// lockup, groups with small uppercase labels, 40px pill items (lilac when
// active), and the account menu at the foot. At 980px and below the same
// content sits in a left sheet opened from the top bar.

export type StudioSidebarProps = {
  handle: string
  groups: readonly NavGroup[]
  /** The brand lockup, rendered on the server. */
  brand: React.ReactNode
  /** The plan card (Owner and Admin), rendered on the server; null for Members. */
  planCard?: React.ReactNode
  account: AccountMenuProps
}

function SidebarContent({ handle, groups, brand, planCard, account, onNavigate }: StudioSidebarProps & { onNavigate?: () => void }) {
  const pathname = usePathname()
  const active = navItemForPath(pathname, handle)
  const base = `/w/${encodeURIComponent(handle)}`
  const main = groups.filter((group) => group.id !== "footer")
  const footer = groups.find((group) => group.id === "footer")

  function renderItems(group: NavGroup) {
    return (
      <ul className="grid gap-0.5">
        {group.items.map((item) => {
          const Icon = NAV_ICONS[item.icon]
          const current = active?.id === item.id
          return (
            <li key={item.id}>
              <Link
                href={`${base}${item.href}`}
                aria-current={current ? "page" : undefined}
                onClick={onNavigate}
                className="flex h-10 w-full items-center gap-3 rounded-full px-3 text-sm leading-5 font-semibold text-muted-foreground transition-colors duration-350 ease-flow hover:bg-surface-2 hover:text-ink aria-[current=page]:bg-lilac aria-[current=page]:text-ink"
              >
                <Icon strokeWidth={1.8} aria-hidden="true" className="size-4.5 shrink-0" />
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="flex min-h-full flex-col gap-5">
      <div className="px-2">{brand}</div>
      <nav aria-label="Main" className="grid gap-5">
        {main.map((group) => (
          <div key={group.id} className="grid gap-0">
            {group.label ? (
              <p className="px-3 pb-1.5 text-[11px] leading-4 font-semibold tracking-[.04em] text-dim uppercase">
                {group.label}
              </p>
            ) : null}
            {renderItems(group)}
          </div>
        ))}
      </nav>
      <div className="mt-auto grid gap-3">
        {footer ? <nav aria-label="Account">{renderItems(footer)}</nav> : null}
        {/* A click on the card's link closes the mobile sheet, like a nav item. */}
        {planCard ? <div onClick={onNavigate}>{planCard}</div> : null}
        <AccountMenu {...account} onNavigate={onNavigate} />
      </div>
    </div>
  )
}

export function StudioSidebar(props: StudioSidebarProps) {
  const { navOpen, setNavOpen } = useShell()
  return (
    <>
      <aside
        data-testid="studio-sidebar"
        className={cn(
          "sticky top-0 hidden h-dvh overflow-y-auto border-r border-line bg-surface-side px-3 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-4 pl-[max(0.75rem,env(safe-area-inset-left))] min-[981px]:block",
        )}
      >
        <SidebarContent {...props} />
      </aside>
      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="px-3 pt-6 pb-4" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent {...props} onNavigate={() => setNavOpen(false)} />
        </SheetContent>
      </Sheet>
    </>
  )
}

/** Shown while the session and memberships load: the sidebar's frame only. */
export function StudioSidebarSkeleton() {
  return (
    <aside
      aria-busy="true"
      aria-label="Loading navigation"
      className="sticky top-0 hidden h-dvh border-r border-line bg-surface-side min-[981px]:block"
    />
  )
}
