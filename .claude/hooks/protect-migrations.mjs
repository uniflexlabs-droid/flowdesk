// PreToolUse hook: blocks Edit/Write/NotebookEdit on a migration file that has
// already reached main (mvp-plan U00, hard rule 6). New migrations are allowed.
// Exit 2 blocks the tool call and shows stderr to Claude.
import { execFileSync } from "node:child_process"
import path from "node:path"

let raw = ""
for await (const chunk of process.stdin) raw += chunk

let input
try {
  input = JSON.parse(raw)
} catch {
  process.exit(0)
}

const target = input?.tool_input?.file_path ?? input?.tool_input?.notebook_path
if (!target) process.exit(0)

const cwd = input.cwd || process.cwd()
const git = (args) =>
  execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()

let root
try {
  root = git(["rev-parse", "--show-toplevel"])
} catch {
  process.exit(0)
}

const rel = path
  .relative(path.resolve(root), path.resolve(cwd, target))
  .split(path.sep)
  .join("/")

if (!/^supabase\/migrations\/[^/]+\.sql$/.test(rel)) process.exit(0)

for (const ref of ["main", "origin/main"]) {
  try {
    git(["cat-file", "-e", `${ref}:${rel}`])
    process.stderr.write(
      `Blocked: ${rel} is already on ${ref}. Migrations that reached main are never edited. ` +
        "Write a new migration with `supabase migration new <name>` instead.\n"
    )
    process.exit(2)
  } catch {
    // not on this ref
  }
}
process.exit(0)
