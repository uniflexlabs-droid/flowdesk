"use client"

import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from "react"
import Script from "next/script"

import { publicEnv } from "@/lib/env"

// Cloudflare Turnstile (PG-01 §9), loaded from Cloudflare's script, no npm
// package. Off without NEXT_PUBLIC_TURNSTILE_SITE_KEY: it renders nothing and
// forms send no captchaToken, which is how DEV, CI and tests run. Turn it on
// only together with Supabase Auth CAPTCHA (beta gate).

const SITE_KEY = publicEnv().NEXT_PUBLIC_TURNSTILE_SITE_KEY

/** True when a site key is set and forms must send a token. */
export const TURNSTILE_ENABLED = Boolean(SITE_KEY)

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"

type TurnstileApi = {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string
      action?: string
      theme?: "light"
      size?: "flexible"
      callback: (token: string) => void
      "expired-callback": () => void
      "error-callback": () => void
    }
  ) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

export type TurnstileHandle = {
  /** Tokens are single-use: reset after every request that used one. */
  reset: () => void
}

export function Turnstile({
  action,
  onToken,
  ref,
}: {
  /** Shown in Cloudflare analytics, e.g. "sign-up". */
  action: string
  /** Called with a fresh token, or null when it expires or fails. */
  onToken: (token: string | null) => void
  ref?: Ref<TurnstileHandle>
}) {
  const container = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  useEffect(() => {
    onTokenRef.current = onToken
  }, [onToken])

  const render = useCallback(() => {
    if (!SITE_KEY || !container.current || !window.turnstile || widgetId.current) return
    widgetId.current = window.turnstile.render(container.current, {
      sitekey: SITE_KEY,
      action,
      theme: "light",
      size: "flexible",
      callback: (token) => onTokenRef.current(token),
      "expired-callback": () => onTokenRef.current(null),
      "error-callback": () => onTokenRef.current(null),
    })
  }, [action])

  useEffect(() => {
    // The script may already be loaded (client navigation back to the page).
    render()
    return () => {
      if (widgetId.current) window.turnstile?.remove(widgetId.current)
      widgetId.current = null
    }
  }, [render])

  useImperativeHandle(ref, () => ({
    reset() {
      onTokenRef.current(null)
      if (widgetId.current) window.turnstile?.reset(widgetId.current)
    },
  }))

  if (!SITE_KEY) return null

  return (
    <>
      <Script src={SCRIPT_SRC} strategy="afterInteractive" onReady={render} />
      <div ref={container} className="min-h-16.5" />
    </>
  )
}
