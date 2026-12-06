"use client"

import { createContext, useContext, useEffect, useMemo, useState } from "react"

// Shared state of the studio shell (U09a): whether the mobile navigation sheet
// is open, and the request ID of the page load for the error page. The layout
// is static; the request ID arrives with the streamed sidebar (ShellRequestId).

type ShellState = {
  navOpen: boolean
  setNavOpen: (open: boolean) => void
  requestId: string | null
  setRequestId: (id: string) => void
}

const ShellContext = createContext<ShellState | null>(null)

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const [navOpen, setNavOpen] = useState(false)
  const [requestId, setRequestId] = useState<string | null>(null)
  const value = useMemo(() => ({ navOpen, setNavOpen, requestId, setRequestId }), [navOpen, requestId])
  return <ShellContext value={value}>{children}</ShellContext>
}

export function useShell(): ShellState {
  const state = useContext(ShellContext)
  if (!state) throw new Error("useShell must be used inside ShellProvider")
  return state
}

/** The request ID outside the shell (e.g. the root error page) is unknown. */
export function useShellRequestId(): string | null {
  return useContext(ShellContext)?.requestId ?? null
}

/** Hands the page load's request ID to the shell; renders nothing. */
export function ShellRequestId({ id }: { id: string }) {
  const { setRequestId } = useShell()
  useEffect(() => setRequestId(id), [id, setRequestId])
  return null
}
