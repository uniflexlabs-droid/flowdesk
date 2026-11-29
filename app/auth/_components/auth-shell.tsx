import { Suspense } from "react"

import { BrandLockup } from "@/components/flowdesk/brand-lockup"

import { AuthHero } from "./auth-hero"
import { AuthNotice } from "./auth-notice"

// Split screen (prototype #login): hero on the left from 980px up, a centred
// card on the right. Below 980px the hero gives way to a slim brand band so
// the form comes first. Used by /auth/* and /onboarding.
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh flex-1 min-[980px]:grid-cols-[1.1fr_1fr]">
      <div className="hidden min-[980px]:grid">
        <AuthHero />
      </div>
      <main className="flex min-w-0 flex-col pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-6">
        <div className="pt-6 min-[980px]:hidden">
          <BrandLockup />
        </div>
        <div className="grid flex-1 place-items-start justify-items-center pt-8 pb-[max(2.5rem,env(safe-area-inset-bottom))] min-[980px]:place-items-center min-[980px]:py-12">
          <div className="grid w-full justify-items-center animate-in duration-500 ease-flow fade-in slide-in-from-bottom-1.5">
            {children}
          </div>
        </div>
      </main>
      <Suspense fallback={null}>
        <AuthNotice />
      </Suspense>
    </div>
  )
}
