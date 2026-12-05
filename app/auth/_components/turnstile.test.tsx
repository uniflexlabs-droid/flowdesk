import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

// Turnstile is off without NEXT_PUBLIC_TURNSTILE_SITE_KEY (founder, 2026-12-05):
// nothing renders and no Cloudflare script loads.

async function loadTurnstile(siteKey: string) {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://dev.supabase.example")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", siteKey)
  return import("./turnstile")
}

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

describe("Turnstile", () => {
  it("renders nothing and is disabled without a site key", async () => {
    const { Turnstile, TURNSTILE_ENABLED } = await loadTurnstile("")
    const { container } = render(<Turnstile action="sign-up" onToken={() => {}} />)
    expect(TURNSTILE_ENABLED).toBe(false)
    expect(container.innerHTML).toBe("")
    expect(document.querySelector('script[src*="challenges.cloudflare.com"]')).toBeNull()
  })

  it("is enabled with a site key", async () => {
    const { TURNSTILE_ENABLED } = await loadTurnstile("0x4AAAAAAAtest")
    expect(TURNSTILE_ENABLED).toBe(true)
  })
})
