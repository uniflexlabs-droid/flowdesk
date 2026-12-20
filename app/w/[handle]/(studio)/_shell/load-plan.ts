import "server-only"

import { notFound } from "next/navigation"
import { cache } from "react"

import { createClient } from "@/lib/server"
import { loadEntitlements, loadWorkspacePlan } from "@/modules/entitlements/server"

import { loadShell } from "./load-shell"

const MANAGERS = new Set(["owner", "admin"])

/**
 * The workspace's entitlements (every staff member) and plan (Owner and Admin;
 * null for Members), once per request (React cache): the sidebar's feature
 * check and plan card and the plan page share one read (PR-BR-01).
 */
export const loadPlan = cache(async (handle: string) => {
  const { workspace, membership, requestId } = await loadShell(handle)
  const supabase = await createClient()
  const isManager = MANAGERS.has(membership.role)
  const [entitlements, plan] = await Promise.all([
    loadEntitlements({ supabase, workspaceId: workspace.id, requestId }),
    isManager ? loadWorkspacePlan({ supabase, workspaceId: workspace.id, requestId }) : null,
  ])
  // Access lost after loadShell's check (removed mid-request) reads as no
  // access: the same 404 (SI-BR-10). Anything else is an error.
  if ((!entitlements.ok && entitlements.error.code === "FORBIDDEN") || (plan && !plan.ok && plan.error.code === "FORBIDDEN")) {
    notFound()
  }
  if (!entitlements.ok) throw new Error(`Entitlements failed (request ${requestId})`)
  if (plan && !plan.ok) throw new Error(`Plan failed (request ${requestId})`)
  return { entitlements: entitlements.data, plan: plan?.data ?? null, isManager }
})
