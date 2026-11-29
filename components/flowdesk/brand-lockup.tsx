import { existsSync } from "node:fs"
import { join } from "node:path"

import Image from "next/image"
import Link from "next/link"
import { cn } from "cn"
import { APP_NAME, COMPANY_NAME, COMPANY_WORDMARK } from "@/lib/brand"

// Brand lockup (DESIGN.md 3): logo, a 1px divider, then the app name 14px 600 muted.
// Uses the brand file from public/brand when it exists; until the logo is added
// it falls back to the company text wordmark. Server component only.
// The link is named by its visible text (WCAG 2.5.3), so no aria-label.

const LOGO_CANDIDATES = ["uniflex-lab.svg", "logo.svg", "logo.png"]

const logoFile = LOGO_CANDIDATES.find((file) =>
  existsSync(join(process.cwd(), "public", "brand", file))
)

export function BrandLockup({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex w-fit items-center gap-3 rounded-input text-ink", className)}
    >
      {logoFile ? (
        <Image
          src={`/brand/${logoFile}`}
          alt={COMPANY_NAME}
          width={120}
          height={20}
          className="block h-5 w-auto"
          unoptimized
          priority
        />
      ) : (
        <span className="text-[17px] leading-5 font-bold tracking-[-0.03em]">{COMPANY_WORDMARK}</span>
      )}
      <span className="border-l border-line-strong pl-3 text-sm leading-5 font-semibold text-muted-foreground">
        {APP_NAME}
      </span>
    </Link>
  )
}
