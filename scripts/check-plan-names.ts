// U10-AC-04, PR-BR-03: code never decides by a plan's name. Fails when app code
// holds a plan key ("free", "solo", "studio", "agency") as a quoted string.
// Case-sensitive: keys are lowercase, display copy ("Free") isn't a decision.
// Runs in `pnpm lint`, so in CI. The keys are read from the migrations, not
// repeated here. Test files, fixtures, migrations and scripts may name plans.
// A reviewed exception (e.g. the subscription status "free") ends its line
// with the comment `plan-name-ok`. Runs on Node's own TypeScript support.

import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

export const ALLOW_MARK = "plan-name-ok"

/** Plan keys from `insert into private.plans (key, …) values ('free', …), …`. */
export function planKeysFromSql(sql: string): string[] {
  const insert = /insert\s+into\s+private\.plans\s*\(\s*key\b[^)]*\)\s*values([\s\S]*?);/gi
  const keys = new Set<string>()
  for (const match of sql.matchAll(insert)) {
    for (const row of (match[1] ?? "").matchAll(/\(\s*'([a-z0-9_]+)'/g)) {
      if (row[1]) keys.add(row[1])
    }
  }
  return [...keys]
}

/** Whether a repo path is app code the rule applies to. */
export function isChecked(path: string): boolean {
  const p = path.replaceAll("\\", "/")
  if (!/\.(ts|tsx)$/.test(p)) return false
  if (/\.test\.tsx?$/.test(p)) return false
  if (p === "lib/database.types.ts") return false
  return !/^(supabase|tests|scripts|node_modules|\.next)\//.test(p)
}

export type Finding = { path: string; line: number; text: string }

/** Lines holding a plan key as a whole quoted string, minus allow-marked ones. */
export function findPlanNames(path: string, source: string, keys: readonly string[]): Finding[] {
  if (keys.length === 0) return []
  const literal = new RegExp(`(["'\`])(?:${keys.join("|")})\\1`)
  const findings: Finding[] = []
  source.split(/\r?\n/).forEach((text, index) => {
    if (text.includes(ALLOW_MARK)) return
    if (literal.test(text)) findings.push({ path, line: index + 1, text: text.trim() })
  })
  return findings
}

function main() {
  const migrations = execFileSync("git", ["ls-files", "supabase/migrations"], { encoding: "utf8" })
    .split("\n")
    .filter((file) => file.endsWith(".sql"))
  const keys = [...new Set(migrations.flatMap((file) => planKeysFromSql(readFileSync(file, "utf8"))))]
  if (keys.length === 0) throw new Error("check-plan-names: no plan keys found in supabase/migrations")

  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
    .split("\n")
    .filter(isChecked)
  const findings = files.flatMap((file) => {
    try {
      return findPlanNames(file, readFileSync(file, "utf8"), keys)
    } catch {
      return [] // listed but deleted in the working tree
    }
  })
  if (findings.length === 0) return
  for (const f of findings) console.error(`${f.path}:${f.line}  ${f.text}`)
  console.error(
    `\nPlan names in code (PR-BR-03, U10-AC-04). Decide by feature key with can() or remaining(); ` +
      `for a reviewed exception end the line with "${ALLOW_MARK}".`,
  )
  process.exitCode = 1
}

// Run only when started directly, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
