// pnpm admin:set-plan <handle> <plan-key> [--status trialing|active|free|past_due] [--trial-ends YYYY-MM-DD]
//
// Puts a workspace on a plan by hand during beta (mvp-plan U10, EN-04). Uses
// the secret key, a named trusted flow (mvp-plan §2.6): it reads one workspace
// by handle and calls set_workspace_plan, which ends the open subscription and
// opens the new one with an audit row. Unless FLOWDESK_ENV=dev, it asks for the
// handle to be typed again before changing anything (staging, production).
// Never prints a key. Runs on Node's own TypeScript support: no local imports.

import { createInterface } from "node:readline/promises"
import { pathToFileURL } from "node:url"
import { parseArgs } from "node:util"

import { createClient } from "@supabase/supabase-js"

const STATUSES = ["trialing", "active", "free", "past_due"] as const
type Status = (typeof STATUSES)[number]

export type SetPlanArgs = { handle: string; planKey: string; status: Status; trialEndsAt: string | null }

const USAGE =
  "Usage: pnpm admin:set-plan <handle> <plan-key> [--status trialing|active|free|past_due] [--trial-ends YYYY-MM-DD]"

/** Parses and checks the command line. Throws with a message for the person running it. */
export function parseSetPlanArgs(argv: readonly string[]): SetPlanArgs {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: { status: { type: "string" }, "trial-ends": { type: "string" } },
  })
  const [handle, planKey, ...extra] = positionals
  if (!handle || !planKey || extra.length > 0) throw new Error(USAGE)
  const status = (values.status ?? "active") as Status
  if (!STATUSES.includes(status)) throw new Error(`--status must be one of ${STATUSES.join(", ")}`)
  const trialEnds = values["trial-ends"] ?? null
  if (trialEnds !== null) {
    if (status !== "trialing") throw new Error("--trial-ends goes with --status trialing")
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trialEnds) || Number.isNaN(Date.parse(`${trialEnds}T23:59:59+05:30`))) {
      throw new Error("--trial-ends must be a date like 2027-01-31")
    }
  }
  return {
    handle: handle.trim().toLowerCase(),
    planKey: planKey.trim().toLowerCase(),
    status,
    // The end of that day in India.
    trialEndsAt: trialEnds ? new Date(`${trialEnds}T23:59:59+05:30`).toISOString() : null,
  }
}

async function confirm(question: string, expected: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return (await rl.question(question)).trim().toLowerCase() === expected
  } finally {
    rl.close()
  }
}

async function main() {
  try {
    process.loadEnvFile(".env.local")
  } catch {
    // Values may come from the environment instead.
  }
  const args = parseSetPlanArgs(process.argv.slice(2))
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set")
  const env = process.env.FLOWDESK_ENV ?? "unknown"
  const project = new URL(url).hostname.split(".")[0]

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: workspace, error } = await supabase
    .from("workspaces")
    .select("id, handle, name")
    .eq("handle", args.handle)
    .is("deleted_at", null)
    .maybeSingle()
  if (error) throw new Error(`Couldn't read the workspace: ${error.code}`)
  if (!workspace) throw new Error(`No workspace with handle "${args.handle}"`)

  console.log(`Project ${project} (FLOWDESK_ENV=${env})`)
  console.log(`Workspace ${workspace.name} (${workspace.handle}) → ${args.planKey}, ${args.status}`)
  if (env !== "dev") {
    const sure = await confirm(`This is not DEV. Type the handle to confirm: `, workspace.handle)
    if (!sure) {
      console.log("Not changed.")
      return
    }
  }

  const { error: setError } = await supabase.rpc("set_workspace_plan", {
    p_workspace_id: workspace.id,
    p_plan_key: args.planKey,
    p_status: args.status,
    ...(args.trialEndsAt ? { p_trial_ends_at: args.trialEndsAt } : {}),
  })
  if (setError) {
    const reason = setError.code === "22023" ? setError.message : `error ${setError.code}`
    throw new Error(`Plan not changed: ${reason}`)
  }
  console.log("Done.")
}

// Run only when started directly, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
