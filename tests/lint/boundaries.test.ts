import { fileURLToPath } from "node:url"

import { ESLint } from "eslint"
import { beforeAll, describe, expect, it } from "vitest"

// U01-AC-02: the layer rules in mvp-plan §2.4 fail lint. Lints the fixtures
// (ignored by `pnpm lint`) with the real eslint.config.mjs.

const root = fileURLToPath(new URL("../..", import.meta.url))
const fixtures = "tests/lint/fixtures"

let verdicts: Map<string, string[]>

beforeAll(async () => {
  const eslint = new ESLint({ cwd: root, ignore: false })
  const results = await eslint.lintFiles([fixtures])
  verdicts = new Map(
    results.map((result) => [
      result.filePath.slice(root.length).replaceAll("\\", "/").replace(`${fixtures}/`, ""),
      result.messages.map((message) => `${message.ruleId}: ${message.message}`),
    ]),
  )
}, 120_000)

function messagesFor(file: string): string[] {
  const messages = verdicts.get(file)
  if (!messages) throw new Error(`${file} was not linted`)
  return messages
}

describe("boundary lint", () => {
  it.each([
    ["modules/a/imports-internal.ts", "Import another module only through its index.ts or server.ts"],
    ["app/imports-module-internal.ts", "Routes import a module's index.ts, server.ts or components/ only"],
    ["modules/c/index.ts", "index.ts exports only browser-safe code"],
    ["lib/imports-module.ts", "lib/ never imports from modules/"],
    ["modules/b/domain/imports-react.ts", "domain/ never imports Next.js, React or Supabase"],
    ["modules/b/domain/imports-lib.ts", "domain/ imports only lib/money and lib/dates"],
    ["modules/b/domain/imports-data.ts", "domain/ imports only domain/ code"],
    ["modules/b/components/imports-admin.ts", "The secret-key client is for jobs, webhooks"],
    ["modules/b/jobs/imports-resend.ts", "never Resend directly (EM-01)"],
    ["modules/b/components/imports-resend.ts", "never Resend directly (EM-01)"],
  ])("rejects %s", (file, message) => {
    const messages = messagesFor(file)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain(message)
  })

  it.each([
    "modules/a/imports-index.ts",
    "modules/a/imports-server.ts",
    "modules/b/index.ts",
    "modules/b/server.ts",
    "app/imports-module-components.ts",
    "app/imports-module-server.ts",
    "modules/b/domain/imports-allowed.ts",
    "modules/b/jobs/imports-admin.ts",
  ])("allows %s", (file) => {
    expect(messagesFor(file)).toEqual([])
  })
})
