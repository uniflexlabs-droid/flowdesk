import { BrandLockup } from "@/components/flowdesk/brand-lockup"
import { APP_NAME } from "@/lib/brand"

// Left half of the auth screens (DESIGN.md 4 "Login", prototype .lg-left):
// dot grid on surface-2, flat colour tiles, hero headline, module pills, India line.

const MODULES = [
  { label: "Scope of work", tone: "bg-sky" },
  { label: "Invoices", tone: "bg-amber" },
  { label: "Client portal", tone: "bg-lime" },
  { label: "Chat", tone: "bg-orchid" },
  { label: "Tasks", tone: "bg-lilac" },
] as const

export function AuthHero() {
  return (
    <section
      aria-label={`About ${APP_NAME}`}
      className="bg-dot-grid flex flex-col justify-between gap-12 bg-surface-2 py-12 pr-12 pl-[max(3rem,env(safe-area-inset-left))]"
    >
      <BrandLockup />

      <div className="grid gap-12">
        <Tiles />
        <div>
          <p className="max-w-[13ch] text-[clamp(40px,5.2vw,68px)] leading-none font-bold tracking-[-0.055em] text-balance text-ink">
            <span className="text-hero-gradient">Don&apos;t manage tools,</span> just do{" "}
            <span className="rounded-xl bg-lilac box-decoration-clone px-2">the work.</span>
          </p>
          <p className="mt-4 max-w-[42ch] text-xl leading-7 text-muted-foreground">
            One workspace for scopes, tasks, GST invoices, client updates and chat. From signed
            scope to final handover.
          </p>
        </div>
      </div>

      <div className="grid gap-4">
        <ul className="flex flex-wrap gap-2" aria-label="What is inside">
          {MODULES.map((m) => (
            <li
              key={m.label}
              className={`${m.tone} rounded-full px-3 py-1.5 text-[13px] leading-[18px] font-semibold text-ink`}
            >
              {m.label}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          Built for India. Clients pay you directly by UPI or bank transfer, with no commission.
        </p>
      </div>
    </section>
  )
}

/** Flat colour-block tiles: lilac quarter-rings, violet, lime, orchid circle, mist pill. */
function Tiles() {
  return (
    <div
      aria-hidden="true"
      className="grid w-full max-w-[400px] grid-cols-[1.6fr_1fr_0.62fr] grid-rows-[96px_96px_44px] gap-3"
    >
      <div className="row-span-2 overflow-hidden rounded-b-panel bg-lilac">
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMinYMax slice" className="block size-full">
          <g fill="none" stroke="currentColor" strokeWidth="4" className="text-ink">
            <circle cx="0" cy="100" r="28" />
            <circle cx="0" cy="100" r="50" />
            <circle cx="0" cy="100" r="72" />
            <circle cx="0" cy="100" r="94" />
          </g>
        </svg>
      </div>
      <div className="col-span-2 rounded-bl-panel bg-violet" />
      <div className="rounded-tile bg-lime" />
      <div className="aspect-square max-w-full self-center rounded-full bg-orchid" />
      <div className="rounded-full bg-mist" />
    </div>
  )
}
