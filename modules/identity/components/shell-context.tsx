"use client"

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react"

// Shared state of the studio shell (U09a): whether the mobile navigation sheet
// is open, and the request ID of the page load for the error page. The layout
// is static; the request ID arrives with the streamed sidebar (ShellRequestId).
//
// The request ID is kept in a store outside React state, so handing it over
// never changes the context value (Q-11). A context change while the page is
// still streaming reaches every boundary below the provider, and React renders
// a boundary whose content is still waiting to be revealed on the client, next
// to the server's hidden copy. The context value changes only when someone
// opens or closes the navigation sheet.

type RequestIdStore = {
  get: () => string | null
  set: (id: string) => void
  subscribe: (onChange: () => void) => () => void
}

function createRequestIdStore(): RequestIdStore {
  let current: string | null = null
  const listeners = new Set<() => void>()
  return {
    get: () => current,
    set: (id) => {
      if (id === current) return
      current = id
      listeners.forEach((listener) => listener())
    },
    subscribe: (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
  }
}

type ShellState = {
  navOpen: boolean
  setNavOpen: (open: boolean) => void
  requestIds: RequestIdStore
}

const ShellContext = createContext<ShellState | null>(null)

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const [navOpen, setNavOpen] = useState(false)
  const [requestIds] = useState(createRequestIdStore)
  const value = useMemo(() => ({ navOpen, setNavOpen, requestIds }), [navOpen, requestIds])
  return <ShellContext value={value}>{children}</ShellContext>
}

export function useShell(): ShellState {
  const state = useContext(ShellContext)
  if (!state) throw new Error("useShell must be used inside ShellProvider")
  return state
}

const noStore: RequestIdStore = { get: () => null, set: () => {}, subscribe: () => () => {} }
const serverSnapshot = () => null

/** The request ID outside the shell (e.g. the root error page) is unknown. */
export function useShellRequestId(): string | null {
  const store = useContext(ShellContext)?.requestIds ?? noStore
  return useSyncExternalStore(store.subscribe, store.get, serverSnapshot)
}

/** Hands the page load's request ID to the shell; renders nothing. */
export function ShellRequestId({ id }: { id: string }) {
  const { requestIds } = useShell()
  useEffect(() => requestIds.set(id), [id, requestIds])
  return null
}
