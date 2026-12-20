import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { APP_NAME } from "@/lib/brand"

import { serverEnv } from "@/lib/env"
import { isStyleguideEnabled } from "@/lib/styleguide"

import { MoneyDates } from "./_components/money-dates"
import { Patterns } from "./_components/patterns"
import { PlanLimits } from "./_components/plan-limits"
import { Primitives } from "./_components/primitives"

const colours = [
  { name: "ink", className: "bg-ink" },
  { name: "lilac", className: "bg-lilac" },
  { name: "violet", className: "bg-violet" },
  { name: "orchid", className: "bg-orchid" },
  { name: "mist", className: "bg-mist" },
  { name: "lime", className: "bg-lime" },
  { name: "sky", className: "bg-sky" },
  { name: "amber", className: "bg-amber" },
  { name: "coral", className: "bg-coral" },
  { name: "surface-2", className: "bg-surface-2" },
];

const radii = [
  { name: "input 10", className: "rounded-input" },
  { name: "row 14", className: "rounded-row" },
  { name: "tile 16", className: "rounded-tile" },
  { name: "card 18", className: "rounded-card" },
  { name: "col 20", className: "rounded-col" },
  { name: "panel 24", className: "rounded-panel" },
];

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

// Token check (moved from / in U01a), then the U02 component gallery.
export default function Styleguide() {
  // Dev only (DESIGN.md 1.6): a 404 in production unless the test server opens it.
  if (!isStyleguideEnabled(process.env.NODE_ENV, serverEnv().STYLEGUIDE_ENABLED)) notFound();

  return (
    <main className="mx-auto flex w-full max-w-330 flex-col gap-6 p-8">
      <header className="flex flex-col gap-3">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-[.04em] text-muted-foreground uppercase">
          <span className="size-2.5 rounded-sm bg-lilac" />
          Token check
        </p>
        <h1 className="text-[40px] leading-11 font-bold tracking-[-0.045em] text-balance text-ink">
          {APP_NAME} <span className="rounded-xl bg-lilac px-2">design tokens</span>
        </h1>
        <p className="max-w-[62ch] text-base text-muted-foreground">
          If this page shows Geist, lilac highlights and soft rounded cards, the
          tokens in globals.css are working.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="inline-flex items-center gap-2 rounded-full bg-ink px-[18px] py-2 text-sm font-semibold text-white transition duration-500 ease-flow hover:-translate-y-0.5">
            Primary action
            <ArrowRight className="size-4" strokeWidth={1.8} />
          </button>
          <button className="rounded-full border-[1.5px] border-ink px-[18px] py-2 text-sm font-semibold text-ink transition duration-500 ease-flow hover:bg-ink hover:text-white">
            Outline action
          </button>
          <a
            href="#colours"
            className="self-center text-sm font-semibold text-violet hover:underline"
          >
            Link in violet
          </a>
        </div>
      </header>

      <section id="colours" className="rounded-card border border-line p-5">
        <h2 className="mb-4 text-lg font-bold tracking-[-0.03em]">Colours</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {colours.map((c) => (
            <div key={c.name} className="flex flex-col gap-2">
              <div
                className={`${c.className} h-16 rounded-tile border border-line`}
              />
              <span className="text-xs text-muted-foreground">{c.name}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-card border border-line p-5">
        <h2 className="mb-4 text-lg font-bold tracking-[-0.03em]">Radii</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
          {radii.map((r) => (
            <div key={r.name} className="flex flex-col gap-2">
              <div className={`${r.className} h-16 bg-surface-2 ring-1 ring-line-strong ring-inset`} />
              <span className="text-xs text-muted-foreground">{r.name}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-card border border-line px-5 py-4">
          <p className="text-[13px] font-semibold text-muted-foreground">
            Outstanding
          </p>
          <p className="num text-[27px] leading-[34px] font-medium">
            {rupees.format(1245000)}
          </p>
          <p className="text-xs text-muted-foreground">Mono with Indian grouping</p>
        </div>
        <div className="rounded-card bg-amber px-5 py-4 text-ink/66">
          <p className="text-[13px] font-semibold">Hero tile</p>
          <p className="num text-[27px] leading-[34px] font-medium">INV-0042</p>
          <p className="text-xs">Amber fill, text at 66% ink</p>
        </div>
        <div className="flex flex-col justify-center gap-2 rounded-card border border-line px-5 py-4">
          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-lime px-2.5 py-[3px] text-xs font-semibold text-ink">
            <Check className="size-3" strokeWidth={1.8} />
            Paid
          </span>
          <span className="w-fit rounded-full bg-coral px-2.5 py-[3px] text-xs font-semibold text-ink">
            Overdue
          </span>
          <span className="w-fit rounded-full bg-surface-2 px-2.5 py-[3px] text-xs font-semibold text-muted-foreground ring-1 ring-line-strong ring-inset">
            Draft
          </span>
        </div>
      </section>

      <p className="text-xs text-muted-foreground">
        Tab through the buttons to see the violet focus ring.
      </p>

      <Primitives />
      {/* The inline Calendar works out "today" per visit, so it renders at request time. */}
      <Suspense fallback={null}>
        <MoneyDates />
      </Suspense>
      <Patterns />
      <PlanLimits />
    </main>
  );
}
