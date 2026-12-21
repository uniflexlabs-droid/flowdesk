"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import type { SettingsSection } from "../domain/sections"

// Settings section nav (prototype `.setn`): a card of links grouped under small
// uppercase labels, the current one lilac. Beside the content on wide screens;
// a scrolling row above it at 820px and below.

export function SettingsNav({ handle, sections }: { handle: string; sections: readonly SettingsSection[] }) {
  const pathname = usePathname()
  const base = `/w/${encodeURIComponent(handle)}/settings`
  const groups = [...new Set(sections.map((section) => section.group))]

  return (
    <nav
      aria-label="Settings sections"
      className="flex gap-0.5 overflow-x-auto rounded-card border border-line bg-card p-2 min-[821px]:sticky min-[821px]:top-24 min-[821px]:flex-col min-[821px]:overflow-visible"
    >
      {groups.map((group) => (
        <div key={group} className="contents min-[821px]:grid min-[821px]:gap-0.5">
          <p className="hidden px-3 pt-1 pb-1 text-[11px] leading-4 font-semibold tracking-[.04em] text-muted-foreground uppercase min-[821px]:block">
            {group}
          </p>
          {sections
            .filter((section) => section.group === group)
            .map((section) => {
              const href = `${base}/${section.slug}`
              const current = pathname === href || pathname.startsWith(`${href}/`)
              return (
                <Link
                  key={section.slug}
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className="shrink-0 rounded-row px-3 py-2.5 text-sm leading-5 font-semibold whitespace-nowrap text-muted-foreground transition-colors duration-350 ease-flow hover:bg-surface-2 hover:text-ink aria-[current=page]:bg-lilac aria-[current=page]:text-ink"
                >
                  {section.label}
                </Link>
              )
            })}
        </div>
      ))}
    </nav>
  )
}
