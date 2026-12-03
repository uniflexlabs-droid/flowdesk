import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

// The Supabase Auth templates (U05) link to /auth/confirm with a type that
// app/auth/confirm/route.ts handles, and supabase/config.toml points at them.

const root = fileURLToPath(new URL("../..", import.meta.url))
const read = (file: string) => readFileSync(`${root}/${file}`, "utf8")

const templates = [
  { file: "confirmation.html", key: "confirmation", type: "signup", code: true },
  { file: "magic-link.html", key: "magic_link", type: "magiclink", code: true },
  { file: "recovery.html", key: "recovery", type: "recovery", code: false },
  { file: "email-change.html", key: "email_change", type: "email_change", code: false },
]

describe("Supabase Auth email templates", () => {
  const config = read("supabase/config.toml")
  const route = read("app/auth/confirm/route.ts")

  it.each(templates)("$file links to /auth/confirm with type $type", ({ file, key, type, code }) => {
    const html = read(`supabase/templates/${file}`)
    expect(html).toContain(`href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=${type}"`)
    expect(route).toContain(`"${type}"`)
    expect(html.includes("{{ .Token }}")).toBe(code)
    expect(html).not.toContain("{{ .ConfirmationURL }}")
    expect(config).toMatch(new RegExp(String.raw`\[auth\.email\.template\.${key}\]\r?\nsubject = `))
    expect(config).toContain(`content_path = "./supabase/templates/${file}"`)
  })
})
