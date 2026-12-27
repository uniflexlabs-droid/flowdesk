# FlowDesk — MVP build plan

| | |
|---|---|
| **Status** | Draft — review required |
| **For** | Claude Code, building FlowDesk one unit at a time |
| **Lives at** | `docs/implementation/mvp-plan.md` |
| **Last updated** | 2026-11-29 |
| **Reads with** | `CLAUDE.md`, `DESIGN.md`, `docs/STATE.md`, `docs/product/project-doc.md`, `docs/product/pages/01-signup-and-workspace-setup.md` (PG-01), `02-sign-in-and-invites.md` (PG-02), `docs/product/pricing-and-entitlements.md`, `docs/how-we-build.md`, the design prototype `docs/design/flowdesk-workspace-prototype.html` |

This plan is newer than `project-doc.md`. Where they disagree on scope, this plan wins, and unit U00 brings `project-doc.md` into line.

**Folder layout.** Paths in this plan follow the repo as it exists: no `src/` directory, routes in `app/`, shared code in `lib/`, `components/` and `modules/` at the root (§2.3). Where `DESIGN.md` names a path for UI work (the styleguide, `components/flowdesk/`), this plan uses the same one. The repo was started before this plan, so some units are partly built; §0.6 lists what exists.

---

## 0. How Claude Code uses this plan

### 0.1 Reading rules

- At the start of every session, read **§0 and §1** of this file, then `docs/STATE.md` and `git log -5`.
- Read §2–§5 **only the subsections a unit points to**. Never read the whole file, and never paste it into a prompt.
- Find a unit with `grep -n '^### U17 ' docs/implementation/mvp-plan.md` and read from that line to the next `### U` heading.
- The page specs (`PG-xx`) and the pricing document hold detail this plan doesn't repeat. When a unit lists them as sources, read the named sections.

### 0.2 The loop for every unit

1. **Orient.** Work out the next unit: the first one in §6 whose status in `STATE.md` isn't *Done* and whose dependencies are all *Done*. Say which unit it is and why before doing anything else.
2. **Check decisions.** If the unit lists a decision as **blocking** and `STATE.md` doesn't record an answer, stop and ask. Non-blocking assumptions (§1.7) are followed as written.
3. **Draft the prompt.** Write the work order for the unit (or its first sub-prompt) using the template in §0.4. Save it as `docs/specs/U17a-projects-data.md`. Show it to the founder and wait for "go", unless `STATE.md` says prompts may run without review.
4. **Build.** Do only what the prompt says. Smallest coherent change. No scaffolding for later units.
5. **Verify.** Run every test the prompt lists. Report exactly what passed, what failed and what couldn't be run. Never report a test as passing that didn't run.
6. **Update.** Change every doc the unit made untrue (§5.7), update `STATE.md` (unit status, last verified state, next unit), commit as `U17a: projects and milestones data`, open a PR.
7. **Stop.** One prompt per session. Clear the session before the next one; the files carry everything forward.

If a unit comes out wrong, reset the branch, fix the prompt, run it again. Don't prompt on top of broken code.

### 0.3 Sizing a prompt

| Size | Meaning | Split |
|---|---|---|
| **S** | One prompt | — |
| **M** | Two prompts | **a** data, rules, security and their tests · **b** screens and end-to-end tests |
| **L** | Three or more | As listed in the unit |

One prompt should touch one module, at most one migration, and roughly 20 files or fewer. If a draft goes beyond that, split it and record the split in `STATE.md`.

### 0.4 Prompt template

```markdown
# U17a — Projects and milestones: data and rules

**Goal:** one or two sentences, from the unit.
**Read first:** mvp-plan.md §3.2, §3.6 and unit U17; any PG-xx sections listed.
**Build:**
- bullet per deliverable (tables, functions, use cases, components, routes)
**Rules to enforce:** the unit's rule IDs (e.g. PR-01…PR-06)
**Hard constraints:** CLAUDE.md hard rules that apply (RLS, tenant columns, money in paise …)
**Not in this prompt:** what waits for the next prompt or a later unit
**Acceptance:** the unit's AC IDs this prompt satisfies
**Tests to write and run:** unit / database / integration / end-to-end, by name
**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm db:test
(plus pnpm test:e2e -- tests/e2e/<module> when the prompt has screens)
**Report back:** files changed · migrations added · test results (passed / failed / not run) · deviations from the plan · follow-ups
```

### 0.5 Stop and ask when

- A business rule needed to finish isn't in this plan, the page specs or the decisions in `STATE.md`.
- The plan contradicts the code or another document.
- The work needs a runtime dependency that isn't in §2.1.
- A migration would change or delete data created by an earlier unit.
- A database security policy would have to be loosened.
- A test can only pass by changing an acceptance criterion.

Ask one question, with a recommended answer.

### 0.6 Starting point (what the repo already has)

The repo was scaffolded and sign-in/sign-up were built before this plan. U00 records this in `STATE.md`; each unit below builds on these files instead of recreating them, and brings them into line with the unit where they differ.

| Exists | Files | Counts towards |
|---|---|---|
| Next.js 16 scaffold, pnpm, TypeScript strict + `noUncheckedIndexedAccess`, ESLint flat config, Prettier, Vitest | `package.json`, `tsconfig.json`, `eslint.config.mjs`, `.prettierrc`, `vitest.config.mts` | U01 (U01a added Playwright, test projects, `lib/env.ts`, Sentry, boundary lint; CI, Vercel and staging wait for U01b) |
| Instruction layer | `CLAUDE.md`, `AGENTS.md`, `DESIGN.md`, `.claude/skills/supabase*`, `.agents/skills/` | U00 (partly; see U00) |
| Tokens and fonts; auth components restyled | `app/globals.css`, `app/layout.tsx`, `components/ui/{button,card,checkbox,input,label,sonner,tabs,alert,input-otp}.tsx`, `components/flowdesk/brand-lockup.tsx` | U02 (partly; `DESIGN.md` §0 checklist tracks the rest) |
| Supabase clients and session refresh | `lib/client.ts`, `lib/server.ts`, `lib/middleware.ts`, `proxy.ts`, `lib/database.types.ts` | U03 (partly) |
| Identity tables: `workspaces`, `workspace_members`, `profiles`, `create_workspace` | `supabase/migrations/20261125182346_identity_and_workspaces.sql`, cross-tenant tests in `tests/rls/` | U06 (partly; no invitations, handles or handle history yet) |
| Sign-up, check email, verify code, callback/confirm handlers, workspace setup | `app/auth/{sign-up,check-email,verify,callback,confirm,error}/`, `app/onboarding/`, `app/auth/actions.ts`, `lib/auth/` | U07 (partly) |
| Sign-in, forgot and update password, `next` handling, sign-out | `app/auth/{login,forgot-password,update-password}/`, `lib/auth/redirect.ts` | U08 (partly) |
| Placeholder dashboard | `app/(app)/dashboard/page.tsx` | Replaced in U09 by `app/w/[handle]/(studio)/dashboard/` |

The names in the existing migration are the names used throughout this plan: the membership table is `workspace_members`, the workspace type column is `kind` (enum `workspace_kind`) and roles are the enum `workspace_role` (ADR-0007).

---

## 1. The MVP at a glance

### 1.1 What FlowDesk is

One workspace where an Indian creative or digital studio runs its client work: leads, clients, a service catalog, price cards, quotations, contracts and scopes of work, projects and tasks, GST invoices, a payments ledger and expenses. The studio's clients get a portal where they sign, follow progress, approve work and see what they owe.

The rule everything rests on: **every fact is entered once, and everything else reads it from there** (`project-doc.md`, "The rule everything rests on").

### 1.2 Who it's for

| Segment | Size | Status |
|---|---|---|
| Freelancers | 1 person, typically 3–5 clients | Supported. **Freelancer** workspace: one seat, no internal review step |
| Small studios | 2–10 | **Core.** Defaults are designed around them |
| Growing agencies | 10–50 | Supported. **Business** workspace with Admins and approvals |
| Large agencies | 50+ | Not targeted in the MVP |

Clienter is treated as the main competitor. Its modules and user flow are the baseline FlowDesk must cover (see §9.3).

### 1.3 The main journey

**Studio side:**

```
Lead ─► price card or quotation ─► client accepts
     ─► contract (once per client) + scope of work (per project) ─► client signs in portal
     ─► project created with milestones ─► tasks: Start ─► Complete ─► review ─► client approval
     ─► invoices raised from the scope's payment schedule (advance, milestones, balance)
     ─► client pays outside FlowDesk (UPI QR / bank) ─► studio records payment ─► ledger
     ─► expenses recorded against the project ─► project closed with its numbers
```

**Client side (portal):** one email link, no password → sees what needs them (sign, approve, pay) → signs → follows progress → approves or asks for changes → sees invoices with UPI QR and bank details → messages the studio → downloads released files.

### 1.4 Modules in the MVP

| Area | Modules |
|---|---|
| Identity | Sign-up, workspace setup, sign-in, team invites, roles, workspace switching |
| CRM | Clients, contacts, leads, notes, meetings log, calls log |
| Sales | Service catalog (services and packages), price cards, quotations, contracts, scopes of work, e-signature |
| Work | Projects, milestones, tasks and to-dos, task timer, reviews and approvals, My work |
| Money | Tax invoices, retainer invoices (advance), credit notes, payments ledger (in and out), expenses, payment reminders |
| Client portal | Home, projects, approvals, documents, invoices, files, messages |
| Everywhere | Docs hub, files, global search, notifications, dashboard and progress metrics, plans and limits |

### 1.5 Core, complete and later

- **Core MVP (weeks 1–5):** units U00–U39. This is what the beta runs on.
- **Complete MVP (after week 5, before paid launch):** U40–U47. Recurring retainer invoices, time adjustment requests, custom fields, calendar, import and export, audit log viewer, subscription billing for FlowDesk itself, launch hardening.
- **Post-MVP:** §8. Marketplace, storefront, AI notetaker, Issues, Deals, WhatsApp, Razorpay payment links, Google Calendar and Meet sync, native apps, foreign-currency invoices, pomodoro.

### 1.6 Timeline

The founder's target is **five weeks** for the core MVP.

| Week | Phases | Units |
|---|---|---|
| 1 | Foundations; identity and workspace | U00–U12 |
| 2 | CRM and portal foundation; projects and work | U13–U20 |
| 3 | Sales documents | U21–U26 |
| 4 | Billing and finance | U27–U33 |
| 5 | Portal, files, messages; search, notifications, dashboard; beta gate | U34–U39, §6.3 |

Five weeks is possible only if each unit takes one or two sessions and nothing grows on the way. The order is built so that **stopping at any phase boundary leaves a working, tested product.** If time runs out, cut from the end of a phase, never by skipping tests or security work.

### 1.7 Decisions

**Confirmed** (by the founder; don't reopen without asking):

| Area | Decision |
|---|---|
| Market | India first: INR, GST invoices, UPI and bank transfer. Creative and digital service businesses |
| Workspace types | Freelancer and Business only. Team size is a seat count. Optional team-size band at setup (Business) |
| Sign-in | Google, email + password, email sign-in link. No phone OTP, no GitHub. Microsoft on request |
| Accounts | One owned workspace per account. No "Add account" (several accounts at once) |
| Roles | Owner, Admin, Member, plus Client (external). Only the Owner makes Admins. Job title is free text |
| Invites | Expire in 7 days; resend or cancel by Owner/Admin; work only for the invited email |
| URLs | The workspace is in every app URL: `/w/<handle>/…` |
| Platform | Web only. Native apps after launch |
| Out of MVP | Marketplace, storefront, AI notetaker, a separate Deals module |
| Money flow | Clients pay the studio directly. Invoices show a UPI QR and bank details from settings. The studio marks an invoice paid or partly paid with the amount, which creates a ledger record. **No "I've paid" button for clients** |
| Ledger | One payments ledger for money in and out, allocated to invoices and expenses |
| Expenses | Always tied to a project. A simple record of out-of-pocket spend |
| Sales documents | Quotation is a commercial document sent directly. Scope of work stays. Retainer invoices of **both** kinds: advance before work, and recurring per cycle |
| Catalog | A configurable service catalog. Price cards are sent with service contracts. A client can accept a package directly, though most will talk first |
| Tasks | One task model, linkable to any record. Due date plus planned start and end time. **Start** begins a timer and records the date; **Complete** stops it. No pause. A task is overdue only after its due date has passed |
| Documents | Every generated document and every uploaded file appears in Docs |
| Custom fields | Only on the top plan |
| Search | A global search bar |
| Portal | The client portal is a core module |
| Stack | Next.js, Vercel, shadcn/ui (Base UI, Nova preset), Tailwind, Supabase, PostHog |
| Repo | GitHub organisation `uniflexlabs-droid` |

**Assumptions** (followed unless the founder changes them; the unit named is the last moment to change cheaply):

| ID | Assumption | Before |
|---|---|---|
| A-01 | The UI and code say **Client**, not Customer. "Customers" in the module outline means Clients | U13 |
| A-02 | **Contracts** are reusable templates (service contract, retainer agreement, NDA) signed once per client. A **scope of work** is per project and either includes the standard terms or refers to the client's signed contract | U24 |
| A-03 | Accepting a package on a price card creates a **package request** for the studio to follow up. It never creates an agreement or invoice by itself | U25 |
| A-04 | With no pause, task time = **working hours between Start and Complete**, using the workspace's working hours (default Mon–Sat 10:00–19:00 IST). Raw timestamps are kept. Parallel tasks may overlap | U19 — **blocking** |
| A-05 | Members don't see leads, sales documents, invoices or payments. Owner and Admin do | U13 |
| A-06 | Issues are post-MVP until defined. Client change requests go through approvals | U20 |
| A-07 | Razorpay payment links and WhatsApp alerts are post-MVP. Start Meta Business verification early anyway | — |
| A-08 | Foreign clients and export invoices (LUT, USD) are post-MVP | U27 |
| A-09 | E-signature = typed name + consent + audit trail + document hash. Not Aadhaar eSign. Lawyer review before launch | U24 |
| A-10 | Plan values in the pricing draft are seed data; changing them changes data, not code. Custom fields are on the top plan only | U10 |
| A-11 | Spreadsheet import (clients, contacts, catalog) is in the complete MVP, not the core | U44 |
| A-12 | Time adjustment requests ("ask your admin to change the time") are built only if confirmed | U41 |
| A-13 | A chartered accountant reviews invoice fields, numbering, rounding and the handling of advances **before real invoices are issued** | U27 — **blocking for beta** |
| A-14 | The ledger records money in (from clients) and money out (expenses). No vendor bills, no bank reconciliation | U30 |
| A-15 | Members see their projects' clients and contacts (read only), not the whole client list | U13 |
| A-16 | No local Supabase or Docker. Every database, integration and end-to-end test runs against the hosted DEV project. End-to-end tests get auth links and codes from Supabase's admin `generateLink` (secret key in the test setup only, DEV only) and app emails from the capture outbox; real email delivery is a manual check | U01 |

---

## 2. Architecture and engineering rules

### 2.1 Stack

Use the latest stable version of each at scaffold time (U01), pin it in `package.json`, and record it in ADR-0001. For Next.js, read the docs bundled in `node_modules/next/dist/docs/` (see `AGENTS.md`) instead of relying on memory: Next.js 16 changed several APIs.

| Concern | Choice | Notes |
|---|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript `strict` | One modular application. Turbopack dev server |
| Package manager | pnpm | Lockfile committed |
| Styling | Tailwind CSS v4 | Tokens as CSS variables in `@theme` (§4.1) |
| Components | shadcn/ui with **Base UI** primitives, **Nova** preset, restyled to FlowDesk tokens | Components are copied into `components/ui` and owned by us |
| Icons | lucide-react | shadcn default |
| Database, auth, files, realtime | Supabase (Postgres 17), region **ap-south-1 (Mumbai)** | `@supabase/ssr` for cookies; publishable key in the browser, secret key server-only |
| Migrations and types | Supabase CLI | `supabase/migrations/*.sql`; `supabase gen types` into `lib/database.types.ts` (`pnpm db:types`) |
| Validation | Zod | One schema per input, shared by form and server action |
| Forms | React Hook Form + Zod resolver | |
| Client data cache | TanStack Query | **Only** where a client component must refetch or poll. Not a default |
| Rich text | Tiptap | Stored as JSON, plus plain text for search |
| PDFs | `@react-pdf/renderer` | Server-side only |
| UPI QR | `qrcode` | From a `upi://pay` link |
| Dates | `date-fns`; time zones through `Intl.DateTimeFormat` (no `@date-fns/tz`, STATE.md 2026-11-30) | All time-zone maths goes through `lib/dates.ts` |
| Drag and drop | dnd-kit | Task board only |
| Background jobs and schedules | Inngest | Retries, idempotency, crons |
| App email | Resend + React Email | Behind an `EmailSender` port (§2.12). A capture adapter records emails in development and tests (§2.12) |
| Auth email | Supabase Auth through Resend SMTP | Supabase's built-in sender can't be used for real users |
| Bot protection | Cloudflare Turnstile via Supabase Auth CAPTCHA | Sign-up, sign-in link, public forms |
| Analytics | PostHog | IDs only (§2.10) |
| Errors | Sentry | PII scrubbed |
| Tests | Vitest, React Testing Library, Playwright, `@axe-core/playwright` | Database tests are Vitest against the hosted DEV project (§5.1). No local Supabase, no Docker |
| CI and hosting | GitHub Actions; Vercel with functions in **bom1 (Mumbai)** | |
| Boundary lint | `eslint-plugin-boundaries` (or dependency-cruiser) | Enforces §2.4 |

**No other runtime dependency** without asking (§0.5).

### 2.2 Environments

| Environment | Database | App | Email | Used for |
|---|---|---|---|---|
| Development | Supabase **DEV** project (hosted, Mumbai; the one `.env.local` points at) | `pnpm dev` | Auth email: Supabase's sender until custom SMTP. App email: the capture adapter (§2.12) | Building and all tests |
| Preview | Supabase **staging** project (Mumbai) | Vercel preview per PR | Resend test domain | Reviewing a PR |
| Production | Supabase **production** project (Mumbai, Pro plan) | Vercel production | Resend, verified domain with SPF, DKIM, DMARC | Real users |

- Migrations reach DEV with `supabase db push` before the database tests of the unit that adds them run (DEV is shared, so push only migrations that are ready). They reach staging automatically when a PR merges to `main`. Production gets them from a tagged release with a manual approval step in GitHub Actions.
- Secrets live in Vercel and GitHub environment secrets only. `.env.example` (and `.env.test.example` for test-only variables) lists every variable with no values. `lib/env.ts` validates all variables with Zod at startup and fails fast.
- The Supabase MCP server in `.mcp.json` points at the **DEV or staging** project, read-only. Never production.

### 2.3 Folder structure

```
flowdesk/                           no src/ directory; the @/* alias maps to the repo root
├─ app/                             routes only: pages, layouts, route handlers
│  ├─ auth/                         public auth pages and handlers (exists):
│  │  │                             login, sign-up, check-email, verify, forgot-password,
│  │  │                             update-password, error, callback/route.ts, confirm/route.ts
│  │  ├─ _components/               auth-only UI (forms, shell, hero)
│  │  └─ actions.ts                 auth server actions
│  ├─ onboarding/                   workspace setup after sign-up (exists)
│  ├─ (dev)/styleguide/             component gallery, notFound() in production (U02, DESIGN.md §1.6)
│  ├─ invite/[token]/               invite acceptance
│  ├─ d/[token]/                    public document (quotation) view
│  ├─ p/[token]/                    public price card
│  ├─ w/[handle]/
│  │  ├─ (studio)/                  dashboard, my-work, clients, leads, catalog, price-cards,
│  │  │                             quotes, contracts, scopes, projects, tasks, invoices,
│  │  │                             payments, expenses, docs, settings
│  │  └─ portal/                    client portal (separate layout and data access)
│  ├─ api/inngest/route.ts
│  ├─ api/files/[id]/route.ts       authorised download → short-lived signed URL
│  └─ layout.tsx · page.tsx · not-found.tsx · global-error.tsx · globals.css
├─ modules/<module>/
│  ├─ index.ts                      public API, browser-safe: domain rules, schemas, types
│  ├─ server.ts                     public API, server-only (`import "server-only"`): use cases
│  ├─ domain/                       pure rules and types; imports nothing from Next.js or Supabase
│  ├─ application/                  use cases, one file each (e.g. issue-invoice.ts)
│  ├─ data/                         reads and writes through the Supabase client
│  ├─ schemas.ts                    Zod schemas
│  ├─ actions.ts                    server actions: thin
│  ├─ components/                   UI specific to this module
│  └─ jobs/                         Inngest functions, if any
├─ components/
│  ├─ ui/                           shadcn primitives, restyled (exists)
│  └─ flowdesk/                     shared FlowDesk composites (§4.2): StatusPill, PageHeader,
│                                   EmptyState … and the brand lockup (exists)
├─ lib/
│  ├─ client.ts · server.ts         Supabase browser and server clients (exist)
│  ├─ middleware.ts                 updateSession(), called by proxy.ts (exists)
│  ├─ admin.ts                      secret-key client, server-only (U03)
│  ├─ database.types.ts             generated by pnpm db:types (exists)
│  ├─ auth/                         auth helpers (exists) + guards.ts: requireUser, requireMember,
│  │                                requireClient (U06)
│  ├─ utils.ts                      cn re-export (exists)
│  ├─ env · errors · result · money · dates · validators · logger · analytics · rate-limit (U03, U04)
│  ├─ email/                        EmailSender port, Resend and capture adapters, sendEmail() (U05)
│  └─ jobs/                         Inngest client and events, shared jobs, the served function list (U05)
├─ emails/                          React Email templates, theme and base layout (U05)
├─ pdf/                             PDF templates
├─ proxy.ts                         session refresh (Next.js 16's name for middleware) (exists)
├─ supabase/  config.toml · migrations/ · templates/ (Auth emails, U05) (exists)
├─ tests/     rls/ (database and cross-tenant tests, Vitest, exists) · e2e/<module>/ · fixtures/ · setup/
├─ public/brand/                    logo files (exists)
└─ docs/ · .claude/ · CLAUDE.md · AGENTS.md · DESIGN.md     (see how-we-build.md)
    docs/  implementation/mvp-plan.md · STATE.md · product/ · decisions/ · domains/ · specs/ ·
           design/ (prototype) · prompts/ (earlier work orders)
```

**Modules and what they own:**

| Module | Owns | Built in |
|---|---|---|
| `identity` | profiles, workspaces, workspace members, invitations, handle history | U06–U11 |
| `entitlements` | features, plans, plan versions, subscriptions, add-ons, overrides, usage | U10, U46 |
| `settings` | workspace settings: business, tax, payments, document defaults, portal defaults, working hours | U12 |
| `clients` | clients, contacts | U13 |
| `portal` | no tables; read models for the client role | U14, U35 |
| `leads` | leads, package requests | U15, U25 |
| `activity` | notes, meetings, calls, record events | U16 |
| `work` | projects, project members, milestones, tasks, reviews, time entries | U17–U20 |
| `catalog` | services, packages, price cards | U21, U25 |
| `documents` | numbering sequences, share links, signatures, document events; GST and totals domain; PDF rendering | U22 |
| `sales` | quotations, contract templates, contracts, scopes of work and their versions, payment schedules | U23, U24, U26 |
| `billing` | invoices, credit notes, recurring profiles, reminders | U27–U29, U31, U33, U40 |
| `finance` | payments, allocations, expenses, expense categories | U30, U32 |
| `files` | files | U34 |
| `messaging` | threads, messages, read markers | U36 |
| `notifications` | notifications, preferences | U37 |
| `search` | search functions only | U38 |
| `customFields` | field definitions (values live on owning rows) | U42 |
| `audit` | audit log | U04 (writes), U45 (viewer) |

### 2.4 Layers and dependency rules

```
app/ (routes)  ──►  modules/<x>/index.ts   ──►  domain/, schemas.ts
               └─►  modules/<x>/server.ts  ──►  application/  ──►  domain/
                                                              └─►  data/  ──►  lib/server.ts
```

| Allowed | Forbidden |
|---|---|
| Routes import a module's `index.ts`, `server.ts` and `components/` | Routes calling Supabase directly |
| A module imports another module's `index.ts` or `server.ts` | Importing another module's internal files |
| `index.ts` exports browser-safe code only (`domain/`, `schemas.ts`, types), so Client Components can import it | `index.ts` exporting `application/`, `data/`, `jobs/` or `actions` (lint) |
| `application/` calls `domain/` and `data/` | Business rules in components, actions or SQL triggers that duplicate a domain rule |
| `domain/` imports only other `domain/` code and `lib/money`, `lib/dates` | `domain/` importing Next.js, React or Supabase |
| `lib/` imports nothing from `modules/` | Circular module dependencies |

- **Server actions are thin:** parse input with Zod → resolve the workspace and check the role → call one use case → revalidate → return a `Result`.
- **One use case per business operation** (`issueInvoice`, `recordPayment`, `signScope`). Every screen, job and webhook that performs that operation calls the same use case.
- A cross-module operation that must be atomic (e.g. *record payment and allocate it*) is one **database function** called by one use case. Don't spread a transaction across several client calls.
- The lint rule from U01 fails the build on a forbidden import.

### 2.5 Server and client components

- Server Components by default. Add `'use client'` only for interaction: forms, menus, the board, the command palette.
- Pages read data through module queries in Server Components. Pass plain serialisable props down.
- Mutations go through Server Actions. Route handlers are only for: auth callbacks, Inngest, file downloads, public token pages that need POST, and webhooks.
- After a mutation, revalidate the affected route or tag. Don't hand-sync caches.

### 2.6 Data access and auth in code

- **Always use the user-scoped Supabase client** (`lib/server.ts`; `lib/client.ts` in Client Components), so database security rules apply to every query.
- The **admin (secret-key) client** lives in `lib/admin.ts`, starts with `import 'server-only'`, and may be used only in: Inngest jobs, webhooks, test setup, and the few trusted flows named in units (so far: the rate limiter in `lib/rate-limit.ts`, U04). Every admin-client query sets `workspace_id` explicitly, except the rate limiter's: `rate_limits` has no `workspace_id` (§3.1).
- Verify the user on the server with `getClaims()` or `getUser()`. Never trust `getSession()` alone on the server.
- `proxy.ts` refreshes the session cookie through `updateSession()` in `lib/middleware.ts`. It never makes authorisation decisions.
- `requireMember(handle, { roles })` in `lib/auth/guards.ts` resolves the workspace from the URL handle, checks the current membership and returns `{ user, workspace, membership }`. Every studio page and action calls it. `requireClient(handle)` does the same for portal pages.
- Queries still filter by `workspace_id`, for index use and readability. **Correctness comes from the database policy, not the filter.** If a query only returns the right rows because of a filter, the policy is wrong.

### 2.7 State: where each kind lives

| Kind | Source of truth | Rule |
|---|---|---|
| Business data | Postgres | Never copied into client state for editing beyond a form's lifetime |
| Server-fetched data | Server Components; TanStack Query only for client refetching | No global store of server data |
| Form state | React Hook Form | Reset from server data after save |
| URL state | Search params: filters, sort, page, selected tab, open drawer ID | Shareable, survives refresh |
| Local UI state | `useState` | Menus, hover, local toggles |
| Shared client-only state | React context, sparingly | Command palette open, sidebar collapsed. No state library |
| Derived values (totals, balances, progress, overdue) | Computed in `domain/` or maintained by a database trigger | Never stored by app code; never recomputed differently in two places |

### 2.8 Validation

- Every input is parsed by a Zod schema in the module's `schemas.ts`. The same schema drives the form and the server action.
- The database has its own constraints (not null, checks, uniques, foreign keys) as the last line of defence. A constraint failure maps to a `CONFLICT` or `VALIDATION` error, never a 500.
- Indian formats get dedicated validators in `lib/validators.ts`: GSTIN (format + check character), PAN, IFSC, UPI ID, Indian PIN code, phone (+91).

### 2.9 Errors

Every server action and use case returns a `Result`:

```ts
type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };
type AppError = {
  code: 'VALIDATION' | 'UNAUTHENTICATED' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT'
      | 'LIMIT_REACHED' | 'RATE_LIMITED' | 'EXTERNAL' | 'INTERNAL';
  message: string;                         // safe to show the user
  fieldErrors?: Record<string, string[]>;
  requestId: string;
};
```

| Code | When | UI |
|---|---|---|
| `VALIDATION` | Bad input | Inline field errors; focus the first |
| `UNAUTHENTICATED` | Signed out | Redirect to sign-in, then back |
| `FORBIDDEN` | Role can't do it | "You don't have access to do that." No detail about the resource |
| `NOT_FOUND` | Missing **or** not visible | Same page as a true 404. Never reveal that a hidden record exists |
| `CONFLICT` | Stale edit, duplicate, wrong state | Explain and offer a reload |
| `LIMIT_REACHED` | Plan limit | Limit banner with the upgrade path (§4.2) |
| `RATE_LIMITED` | Too many requests | "Try again in a minute." |
| `EXTERNAL` | Resend, Inngest, storage failed | "Saved, but we couldn't send it. Try again." Never a false success |
| `INTERNAL` | Anything unexpected | Generic message with the request ID; reported to Sentry |

Expected failures are returned, not thrown. Unexpected ones are thrown, caught at the boundary, logged with the request ID and turned into `INTERNAL`. Never swallow an error. Never return success after a failed write.

### 2.10 Logging, monitoring and analytics

- **Request IDs** are generated in `proxy.ts`, passed to every log line, Sentry event and `AppError`.
- **Sentry** for server and client errors. Scrub emails, names, phone numbers, GSTINs, amounts and document text before sending.
- **Logs** are structured JSON (`lib/logger.ts`). Log IDs, not personal data.
- **PostHog**: server-side events for business actions, client-side only for page views. Identify users and workspaces by ID only. Session replay masks all text and inputs. Event names are `object_action` in snake_case (`invoice_issued`). Each unit lists its events.
- **Audit log** (U04): append-only rows for sensitive actions (role changes, issuing or cancelling documents, signatures, payments, deletions, exports). Written by use cases through `write_audit` right after the action succeeds, as the signed-in user (decision 2026-12-02: a separate call, not the same transaction, so an entry can be missing if that call fails). Where a missing entry is unacceptable, the action is a trusted SQL function that writes its entry in the same transaction through `private.insert_audit`. `entity_id` is not checked against the workspace until `assert_entity` (U16).

### 2.11 Background jobs (Inngest)

- Use cases emit events after the database commit (`invoice/issued`, `scope/signed`). Jobs react: render PDFs, send email, schedule reminders, notify.
- Every job is **idempotent**: keyed on the event's record ID plus a step name; safe to run twice.
- Retries with backoff are on by default. After the last retry, log to Sentry and mark the related record (e.g. `pdf_status = 'failed'`) so the UI can offer "Try again".
- Schedules run in the **workspace's time zone** (default Asia/Kolkata).
- The free Inngest tier pauses at its monthly limit. Watch usage, and upgrade before launch volume (pricing doc §2.1).

### 2.12 Email

- **Two channels.** Auth emails (confirm, sign-in link, reset) are sent by Supabase Auth through Resend SMTP. App emails (invites, documents, reminders, notifications) are sent by our code.
- App code sends through an `EmailSender` port with two adapters: Resend (preview, production) and a capture adapter (development, tests) that writes each email, HTML and plain text, to `tests/.outbox/` (git-ignored) instead of sending it. End-to-end tests read emails from there.
- From `FlowDesk <notify@…>`. Studio-facing emails to clients show the studio's name as the sender name and set reply-to to the studio's contact email.
- Templates live in `emails/`, one per type, with a plain-text version.
- Every client-facing email has a working link and, for issued documents, the PDF attached.

### 2.13 Files and storage

- One private bucket, `workspace-files`. Path: `{workspace_id}/{entity_type}/{entity_id}/{file_id}-{safe_name}`.
- Storage policies check workspace membership from the path's first segment, plus client visibility for the client role.
- Downloads go through `/api/files/[id]`, which checks access and redirects to a signed URL valid for 60 seconds.
- Limits: 25 MB per file in the MVP. Allowed types: images, PDF, Office documents, text, ZIP, common design files (Figma, Adobe, Sketch exports). Validate type and size on the server; sanitise names.
- Storage used per workspace is maintained by a trigger on the `files` table and checked against `storage.gb` (U10) before upload.
- Generated PDFs live in the same bucket under `{workspace_id}/documents/…` and count towards storage.

### 2.14 Documents and PDFs

- Drafts are previewed live. **Issued or signed documents are frozen:** a snapshot of the data (JSON) and its SHA-256 hash are stored, and the PDF is rendered from that snapshot by a job.
- The PDF is never regenerated from live data. A wrong issued document is fixed with a credit note (invoices) or a new version (scopes, contracts).
- Fonts are embedded. **Check that the chosen font has the ₹ (U+20B9) glyph;** if Geist doesn't, use a fallback such as Noto Sans for currency.
- Until the PDF exists, the UI shows "Preparing PDF…" and offers retry if the job failed.

### 2.15 Money, numbers, tax and dates

| Rule | Detail |
|---|---|
| Money | Integer **paise** in `bigint` columns ending `_paise`. Never floats. Currency column fixed to `INR` in the MVP |
| Quantities | Integer thousandths in `quantity_milli` (1.5 hours = 1500) |
| Rates and percentages | Basis points in `_bp` columns (18% = 1800) |
| Line amount | `round(quantity_milli × rate_paise / 1000)`, half away from zero (12.5 → 13, −12.5 → −13; STATE.md 2026-11-30), using BigInt in `lib/money.ts` (`mulRate`) |
| Discount | Optional per line, in basis points; taxable value = amount − discount |
| GST | Supplier state (workspace) vs place of supply (default: client's billing state; editable per invoice). Same state → CGST and SGST, each at half the rate, each rounded half away from zero on the taxable value. Different state → IGST at the full rate. Tax computed per line, then summed |
| Unregistered studio | No tax lines; the document is titled "Invoice", not "Tax Invoice" |
| Display | `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` → ₹1,23,456.00. Dates as "12 Nov 2026" |
| Time | Store `timestamptz` (UTC). Due dates are `date`. "Today" and "overdue" use the **workspace time zone** |
| Overdue | A thing is overdue when today (workspace TZ) is **after** its due date. On the due date it isn't overdue yet |
| Financial year | 1 April – 31 March, labelled `2026-27` |
| Document numbers | Assigned **when issued**, not at draft, so tax invoices have no gaps. Unique per workspace, series and financial year. At most 16 characters (e.g. `INV/26-27/0001`) |
| Amount limits | Max ₹10 crore per line and ₹100 crore per document, so all values stay well inside JavaScript's safe integers |

All GST logic lives in `modules/documents/domain/gst.ts` with table-driven tests. CA review before real use (A-13).

### 2.16 Security baseline

- Database security rules on **every** table, with tests (§3.2, §5.3).
- Trusted database functions are `security definer` with `set search_path = ''`, check the caller themselves, and are granted only to `authenticated`.
- The secret key never reaches the browser. `server-only` on every module that touches it.
- Server Actions check the role on every call; hiding a button is not a permission.
- Rate limits (Postgres-backed limiter in `lib/rate-limit.ts`) on: sign-in link and reset requests, invite sends, public token pages, public form submissions, search, exports.
- Public token links: 32 random bytes, stored only as a SHA-256 hash, expiring, revocable, `noindex`, every view logged.
- Security headers in `next.config`: CSP, HSTS, `frame-ancestors 'none'`, Referrer-Policy, Permissions-Policy.
- Supabase Auth: enable leaked-password protection and an inactivity timeout of 30 days, confirm email for password sign-ups, Turnstile CAPTCHA. (Some are Pro-plan settings; verify in the dashboard.)
- Rich text is rendered from Tiptap JSON through an allow-list, never as raw HTML.
- Dependencies: `pnpm audit` in CI; Dependabot on.

### 2.17 Performance budgets

- LCP under 2.5 s and INP under 200 ms on a mid-range phone over 4G; CLS under 0.1.
- Lists paginate at 25 by default (keyset pagination on `created_at, id` for long lists).
- Every foreign key and every column used in a filter or sort has an index; every tenant table has an index starting with `workspace_id`.
- No query inside a loop. Fetch related rows in one query or a view.
- Database policies use `(select auth.uid())`, not bare `auth.uid()`, so Postgres evaluates it once per query.

### 2.18 Accessibility and responsiveness

- **WCAG 2.2 AA.** Every page passes an axe scan in its end-to-end test with no serious or critical issues.
- Full keyboard use; visible focus (the design's violet focus ring); dialogs trap and return focus; icons have labels.
- Colour is never the only signal: status pills carry text.
- `--dim` (#8E8E89) on white doesn't meet AA contrast for small text. Use it only for decorative or large text; use `--muted` for small secondary text.
- Studio pages work from 360 px wide. The **portal is designed phone-first.**

### 2.19 Built so these can come later

These are cheap now and expensive to retrofit:

1. **Payments are records, not a "paid" flag** (U30). Marketplace sales and gateway payments will write to the same ledger later.
2. **Use cases are callable from anywhere.** "Create client", "create project", "create scope" never depend on a specific screen, so a marketplace order or a Deals stage can call them later.
3. **People outside the studio are contacts first.** A contact can exist without a client, so a marketplace buyer can be stored without changing the client model.
4. **Reserved feature keys:** `marketplace`, `marketplace.fee_rate`, `ai.credits`, `notify.whatsapp`, `integrations.razorpay`, `deals` exist in the feature catalogue, switched off.
5. **Reserved handles:** `admin`, `api`, `app`, `store`, `shop`, `market`, `www`, `help`, `support`, `portal`, `w`, `d`, `p` and similar can't be workspace handles, so storefront URLs stay free.
6. **Files are private from day one,** with signed links, so paid downloads reuse the same storage.
7. **Polymorphic links use one shape** (`entity_type`, `entity_id`), so new record types (deals, issues) can carry notes, tasks and files without new link tables.
---

## 3. Data model

The exact columns are written in each unit's migration. This section sets the conventions, the security pattern and the shape of the whole model, so units fit together.

### 3.1 Conventions

| Topic | Rule |
|---|---|
| Names | Tables `snake_case`, plural (`invoice_lines`). Columns `snake_case`. Foreign keys `<entity>_id` |
| IDs | `id uuid primary key default gen_random_uuid()` |
| Tenant column | Every tenant table has `workspace_id uuid not null references workspaces(id) on delete cascade`. Recorded exceptions: `profiles` (a person spans workspaces), `rate_limits` (limits run before a workspace exists; secret key only, hashed keys) `private.reserved_handles` (global seed list in schema `private`, unreachable through the API; U06) and the plan catalogue `private.features`, `plans`, `plan_versions`, `plan_features` (global, read only through the entitlement functions; U10) and `india_states` (GST state codes, global seed data, read-only for signed-in users; U12) |
| Same-tenant references | Parents get `unique (id, workspace_id)`; children reference `(parent_id, workspace_id)`. A row can never point at another workspace's row |
| Client column | Records a client can see carry `client_id` directly (projects, quotations, contracts, scopes, invoices, credit notes, files, threads), set once and checked against the parent. This keeps client policies simple and fast |
| Timestamps | `created_at timestamptz not null default now()`, `updated_at` maintained by a shared trigger, `created_by uuid` |
| Status columns | `text` with a `check` constraint, not Postgres enums (easier to extend in migrations) |
| Money and numbers | §2.15: `_paise bigint`, `_bp integer`, `quantity_milli bigint` |
| Deletion | Business records (clients, contacts, projects, services) are **archived** (`archived_at`), not deleted. Drafts can be deleted. Issued, sent or signed documents and payments are never deleted, only cancelled, voided or superseded |
| Editing locked records | Issued, signed and voided rows reject updates to their content through a trigger, except the status fields their state machine allows |
| Optimistic locking | Editable documents have `version integer`. Saves send the version they loaded; a mismatch returns `CONFLICT` |
| Cached totals | Totals and balances that lists sort or filter on (`invoices.amount_paid_paise`, `files` storage sums) are maintained **only** by triggers, never written by app code. A database test recomputes them and compares |
| Polymorphic links | `entity_type text` + `entity_id uuid`, with a trigger that checks the target exists in the same workspace (§2.19 item 7) |
| Search | Searchable tables have a generated `search_tsv tsvector` column with a GIN index, and a trigram index on their name or title (U38) |
| Custom fields | Owning tables get `custom_fields jsonb not null default '{}'` with a GIN index (U42) |
| Migrations | One migration per prompt that needs one. Never edit a migration that has reached staging; write a new one. Each migration has comments explaining *why* |

### 3.2 Tenant isolation and database security

Tenant isolation is a **security invariant**: signed in as one workspace, no query can return another workspace's rows, whatever the code does.

**Helper functions** (schema `private`, not exposed through the API, `security definer`, `stable`, `set search_path = ''`). Functions the app or tests call through the API (`create_workspace`, `write_audit`, `rate_limit_hit`) live in `public`, with execute revoked from everyone and granted only to the role that needs it:

| Function | Returns |
|---|---|
| `private.my_role(ws)` | The caller's role in that workspace, or null |
| `private.is_staff(ws)` | Owner, Admin or Member |
| `private.is_manager(ws)` | Owner or Admin |
| `private.is_owner(ws)` | Owner |
| `private.my_client_id(ws)` | For a client membership, the client they belong to; otherwise null |
| `private.on_project(project_id)` | The caller manages the workspace or is a member of that project |
| `private.client_can_see(ws, client_id, area)` | The client's portal setting for `invoices`, `progress` or `messages` |

**Policy patterns** (each unit applies the right one to each table and tests it):

| Pattern | Read | Write |
|---|---|---|
| **Manager-only** (leads, quotations, catalog, payments, settings) | `is_manager` (`workspace_settings`: `is_staff`, since working hours feed task time; U12a) | `is_manager` |
| **Staff by project** (projects, milestones, tasks, time, project files) | `is_manager` or `on_project` | Per unit: managers, plus members for their own tasks and time |
| **Client-visible document** (scopes, contracts, invoices, credit notes) | `is_manager`, or (`my_client_id = client_id` and status isn't `draft` and the portal setting allows it) | `is_manager`; client actions (sign, approve) only through trusted functions |
| **Client-visible work** (projects, milestones, tasks marked client-visible, client files, threads) | As above, plus the row's `client_visible` flag | Clients write only through trusted functions or narrow insert policies (messages, uploads) |
| **Personal** (personal to-dos, notification rows, preferences) | Owner of the row | Owner of the row |
| **Trusted-function only** (workspace members, invitations acceptance, numbering, signatures) | Per unit | No direct write policy; only `security definer` functions |

**Rules:**

- `alter table … enable row level security` in the same migration that creates the table. A CI test fails if any table in `public` has security disabled (U04).
- Views use `security_invoker = true`.
- Storage policies use the same helpers on the path's first segment (§2.13).
- Trusted functions check the caller's role themselves, validate every argument, and raise a clear error code on failure.
- Every table gets the test matrix in §5.3 before its unit is Done.

### 3.3 Entity map

```mermaid
erDiagram
  WORKSPACE ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : holds
  WORKSPACE ||--o{ INVITATION : sends
  WORKSPACE ||--|| WORKSPACE_SETTINGS : configures
  WORKSPACE ||--o| SUBSCRIPTION : "is on"
  WORKSPACE ||--o{ CLIENT : serves
  CLIENT ||--o{ CONTACT : has
  MEMBERSHIP }o--o| CLIENT : "client role belongs to"
  WORKSPACE ||--o{ LEAD : tracks
  LEAD }o--o| CLIENT : "converts to"
  WORKSPACE ||--o{ SERVICE : catalogs
  PACKAGE }o--o{ SERVICE : bundles
  PRICE_CARD }o--o{ PACKAGE : offers
  PRICE_CARD ||--o{ PACKAGE_REQUEST : receives
  CLIENT ||--o{ QUOTATION : receives
  CLIENT ||--o{ CONTRACT : signs
  CLIENT ||--o{ SCOPE : signs
  SCOPE ||--o{ SCOPE_VERSION : "is frozen as"
  SCOPE ||--o{ SCHEDULE_ITEM : "pays by"
  SCOPE }o--o| PROJECT : "creates or links"
  CLIENT ||--o{ PROJECT : owns
  PROJECT ||--o{ MILESTONE : has
  PROJECT ||--o{ TASK : contains
  MILESTONE ||--o{ TASK : groups
  TASK ||--o{ TIME_ENTRY : records
  TASK ||--o{ REVIEW : "is reviewed by"
  CLIENT ||--o{ INVOICE : "is billed by"
  SCHEDULE_ITEM ||--o| INVOICE : "is raised as"
  INVOICE ||--o{ INVOICE_LINE : has
  INVOICE ||--o{ CREDIT_NOTE : "is corrected by"
  PAYMENT ||--o{ ALLOCATION : "is split into"
  ALLOCATION }o--o| INVOICE : settles
  ALLOCATION }o--o| EXPENSE : pays
  PROJECT ||--o{ EXPENSE : incurs
  PROJECT ||--o| THREAD : "talks in"
  THREAD ||--o{ MESSAGE : has
```

Notes, meetings, calls, tasks and files attach to clients, contacts, leads and projects through `entity_type` + `entity_id`.

### 3.4 Entity catalogue

| Entity | Module | Key fields (summary) | Unit |
|---|---|---|---|
| `profiles` | identity | id = auth user, full name, avatar, last workspace | U06 |
| `workspaces` | identity | name, handle, type, team-size band, time zone, deleted/purge dates | U06 |
| `workspace_members` | identity | workspace, user, role, client (client role), job title | U06 |
| `invitations` | identity | kind (member/client), email, role, client/contact, token hash, status, expiry | U06 |
| `workspace_settings` | settings | business, tax, payment, document, portal and working-hours settings | U12 |
| `features`, `plans`, `plan_versions`, `plan_features`, `subscriptions`, `addons`, `entitlement_overrides` | entitlements | per pricing doc §7 | U10 |
| `clients` | clients | name, type (company/individual), billing address, state, GSTIN, portal settings, archived | U13 |
| `contacts` | clients | client (nullable), name, email, phone, role, primary, portal status | U13 |
| `leads` | leads | name, company, contact details, source, stage, estimate, owner, next follow-up, lost reason, converted client | U15 |
| `notes`, `meetings`, `calls`, `record_events` | activity | linked entity; rich text; date, duration, attendees; direction; event type | U16 |
| `projects`, `project_members` | work | client, name, code, status, dates, lead, scope | U17 |
| `milestones` | work | project, name, due date, position, completed at | U17 |
| `tasks` | work | title, status, priority, assignee, due date, planned start/end, project, milestone, linked entity, client-visible, review flags, started/completed at | U18 |
| `time_entries` | work | task, member, started at, ended at, working minutes, billable, invoiced line | U19 |
| `task_reviews` | work | task, reviewer (staff or client), decision, comment | U20 |
| `services`, `packages`, `package_items` | catalog | name, unit, rate, SAC, GST rate; package price and inclusions | U21 |
| `price_cards`, `price_card_packages`, `package_requests` | catalog / leads | title, intro, packages, contract template, link; request details | U25 |
| `document_sequences`, `share_links`, `signatures`, `document_events` | documents | series, FY, next number; token hash, expiry; signer, typed name, hash, IP; sent/viewed events | U22 |
| `quotations`, `quotation_lines` | sales | client or lead, number, status, valid until, lines, totals | U23 |
| `contract_templates`, `contracts` | sales | template body with merge fields; client, snapshot, status | U24 |
| `scopes`, `scope_versions`, `scope_lines`, `scope_schedule_items` | sales | client, project, version, deliverables, exclusions, timeline, payment schedule | U26 |
| `invoices`, `invoice_lines` | billing | kind (tax/retainer), client, project, schedule item, number, dates, place of supply, totals, cached paid/credited | U27 |
| `credit_notes`, `credit_note_lines` | billing | invoice, number, reason, amounts | U31 |
| `payments`, `payment_allocations` | finance | direction, date, amount, method, reference, client; allocation to invoice or expense, TDS | U30 |
| `expenses`, `expense_categories` | finance | project, date, category, vendor, amount, receipt, billable, invoice line | U32 |
| `reminder_log` | billing | invoice, stage, sent at | U33 |
| `files` | files | linked entity, client, name, size, type, path, visibility, release-on-invoice | U34 |
| `threads`, `messages`, `thread_reads` | messaging | project; author, body, attachments; last read | U36 |
| `notifications`, `notification_prefs` | notifications | recipient, type, entity, read at; per-type email setting | U37 |
| `recurring_profiles` | billing | client, lines, frequency, next run, auto-issue | U40 |
| `custom_field_definitions` | customFields | entity type, key, label, type, options, required, position | U42 |
| `audit_log` | audit | actor, action, entity, summary of change, request ID | U04 |

### 3.5 Who can do what

✓ full · R read · own = rows they created or are assigned · proj = on projects they're a member of · — none. Freelancer workspaces have only an Owner (plus clients).

| Resource | Owner | Admin | Member | Client |
|---|---|---|---|---|
| Delete workspace, transfer ownership | ✓ | — | — | — |
| FlowDesk plan and billing | ✓ | R | — | — |
| Workspace settings | ✓ | ✓ | — | — |
| Team: invite or remove members | ✓ | ✓ (members only) | R (list) | — |
| Make or demote Admins | ✓ | — | — | — |
| Clients and contacts | ✓ | ✓ | R (proj, A-15) | R own client and own contact |
| Grant or revoke portal access | ✓ | ✓ | — | — |
| Leads, package requests | ✓ | ✓ | — (A-05) | — |
| Catalog, price cards | ✓ | ✓ | — | — |
| Quotations, contracts, scopes | ✓ | ✓ | — | R own, not drafts; sign |
| Projects, milestones | ✓ | ✓ | R proj | R own, if "progress" on |
| Tasks | ✓ | ✓ | Create in proj; edit own; personal to-dos | R client-visible; approve or request changes |
| Review (approve work) | ✓ | ✓ | — | Client review only |
| Time entries | ✓ | ✓ | Own | — |
| Invoices, credit notes | ✓ | ✓ | — | R own, not drafts, if "invoices" on |
| Payments ledger | ✓ | ✓ | — | — (receipt by email) |
| Expenses | ✓ | ✓ | Create and read own, in proj | — |
| Notes, meetings, calls | ✓ | ✓ | On records they can see; edit own | — |
| Files | ✓ | ✓ | proj | R client-visible in own projects; upload to own projects |
| Messages | ✓ | ✓ | proj | Own project threads, if "messages" on |
| Custom field definitions | ✓ (top plan) | ✓ (top plan) | — | — |
| Export data | ✓ | ✓ | — | — |
| Audit log viewer | ✓ (Agency) | ✓ (Agency) | — | — |

### 3.6 State machines

Every transition is a use case that checks the current state inside the transaction. An invalid transition returns `CONFLICT`. Transition tables are encoded once in each module's `domain/` and tested exhaustively.

**Task** (U18–U20)

```mermaid
stateDiagram-v2
  [*] --> todo
  todo --> in_progress: Start (assignee or manager) · opens time entry
  in_progress --> in_review: Complete · review required
  in_progress --> client_review: Complete · no internal review, client approval needed
  in_progress --> done: Complete · no review needed
  todo --> done: Complete · personal to-do only
  in_review --> done: Approve (manager)
  in_review --> client_review: Approve (manager) · client approval needed
  in_review --> changes_requested: Request changes (manager)
  client_review --> done: Approve (client)
  client_review --> changes_requested: Request changes (client)
  changes_requested --> in_progress: Start · opens new time entry
  done --> in_progress: Reopen (manager)
  todo --> cancelled
  in_progress --> cancelled
  changes_requested --> cancelled
  cancelled --> todo: Restore (manager)
```

- Complete closes the open time entry. No pause (confirmed).
- "Review required" defaults to on for project tasks in Business workspaces and is off in Freelancer workspaces.
- What the client sees: `in_review` shows as "In progress"; `client_review` as "Waiting for your approval"; `done` as "Done".
- Overdue: not `done`/`cancelled` and today is after the due date.

**Invoice** (U27–U31)

| From | To | Action | Who |
|---|---|---|---|
| — | `draft` | Create | Manager |
| `draft` | (deleted) | Delete draft | Manager |
| `draft` | `issued` | Issue: assign number, freeze snapshot, render PDF | Manager |
| `issued` | `cancelled` | Full credit note, only when nothing has been paid | Manager |
| `issued` (retainer) | `converted` | Raise the tax invoice; payments move with it | Manager |

Payment status is **derived**, not a state: `unpaid`, `partly_paid` or `paid`, from allocations, TDS and credit notes. Overdue is derived from the due date.

**Other records**

| Record | States | Notes |
|---|---|---|
| Invitation | `pending` → `accepted` / `cancelled` | Expired is derived from `expires_at` |
| Lead | `new` → `contacted` → `proposal_sent` → `won` / `lost` | `won` only through Convert; `lost` needs a reason |
| Package request | `new` → `contacted` → `converted` / `closed` | |
| Quotation | `draft` → `sent` → `accepted` / `declined`; `sent` → `superseded` | Expired is derived from `valid_until`. Revise = new draft that supersedes |
| Contract | `draft` → `sent` → `signed` / `declined`; `sent` → `voided` | Editing after sending means void and resend |
| Scope | `draft` → `sent` → `signed` / `declined`; `sent` → `draft` (withdraw, new version); `signed` → `superseded` | A signed version is locked; changes are a new version that needs signing |
| Schedule item | `pending` → `ready` → `invoiced` | Paid is derived from its invoice |
| Project | `active` ⇄ `on_hold` → `completed` / `cancelled`; `completed` → `active` | |
| Milestone | `open` → `completed` → `open` | Completes when all its tasks are done or cancelled, or manually if it has none |
| Time entry | `running` → `stopped` → `invoiced` | One running entry per task per person. Invoiced entries are locked |
| Payment | `recorded` → `voided` | Voiding removes its allocations and needs a reason |
| Expense | `recorded` → `billed` / `voided` | Billed = added to an issued invoice |
| Credit note | `issued` | Created issued; never edited |

### 3.7 Numbering series

Per workspace, per series, per financial year, assigned at issue inside the issuing transaction with a row lock on the sequence. Prefixes are editable in settings; the format must stay within 16 characters.

| Series | Default format | Used by |
|---|---|---|
| Tax invoice | `INV/26-27/0001` | U27 |
| Retainer invoice | `RET/26-27/0001` | U29 |
| Credit note | `CN/26-27/0001` | U31 |
| Payment receipt | `RCT/26-27/0001` | U30 |
| Quotation | `QT/26-27/0001` | U23 |
| Scope of work | `SOW/26-27/0001` | U26 |
| Contract | `CTR/26-27/0001` | U24 |

---

## 4. UI system

### 4.1 Tokens

From the final design, `docs/design/flowdesk-workspace-prototype.html` (values in `DESIGN.md` §1.2). One light theme in the MVP; no dark mode.

| Token | Value | Use |
|---|---|---|
| `--bg`, `--surface` | `#FFFFFF` | Canvas, cards |
| `--s2` | `#F4F4F1` | Subtle fills, segmented controls, neutral pills |
| `--side` | `#FAFAF8` | Sidebar |
| `--ink` | `#0E0E0E` | Headings, primary buttons |
| `--body` | `#2B2B29` | Body text |
| `--muted` | `#5C5C58` | Secondary text (meets AA) |
| `--dim` | `#8E8E89` | Decorative or large text only (§2.18) |
| `--line`, `--line2` | `rgba(14,14,14,.10)`, `.18` | Borders |
| `--lilac` | `#EBAEFC` | Active navigation, accent, highlight |
| `--violet` | `#7A2FA6` | Links, focus ring, progress |
| `--orchid` | `#B45FD4` | Notification dot, decorative |
| `--lime` | `#CDF27B` | Success pill background |
| `--amber` | `#FFCB6B` | Waiting / warning pill, hero KPI |
| `--coral` | `#FF9F85` | Problem / overdue pill |
| `--sky` | `#A9CCFF` | Info pill |
| `--mist` | `#DCDED9` | Decorative |
| `--good-ink`, `--bad-ink` | `#2F6312`, `#A23A12` | Positive and negative numbers |
| Fonts | Geist (UI), Geist Mono (numbers, codes) | via `next/font` |
| Radius | Buttons and pills fully rounded; cards 18 px; inputs 10 px | |
| Type | Body 14/20; page title 40/44, weight 700, tracking −0.045em | |
| Motion | `--ease: cubic-bezier(.32,.72,0,1)`; respect `prefers-reduced-motion` | |

Status colours always pair with a text label. Pills: lime = done/paid/signed, amber = waiting/sent/due soon, coral = overdue/declined/failed, lilac = active/selected, sky = informational, neutral = draft/archived.

### 4.2 Component inventory

Build each once, in the unit listed, and reuse it. Each shared component gets a unit test (behaviour) and appears in the dev-only gallery at `/styleguide` (`app/(dev)/styleguide/`) with all its states. Shared composites live in `components/flowdesk/`.

| Component | Purpose | Unit |
|---|---|---|
| Primitives: Button (ink, outline, ghost, small, large), Input, Textarea, Select, Combobox, Checkbox, Radio, Switch, SegmentedControl, Dialog, Sheet (drawer), DropdownMenu, Popover, Tooltip, Tabs, Toast, Skeleton, Avatar, Badge/Pill, Separator | shadcn (Base UI, Nova) restyled to tokens | U02 |
| `PageHeader` | Eyebrow, title, subtitle, actions | U02 |
| `EmptyState` | First-run and filtered-empty variants | U02 |
| `StatusPill` | Maps a record's state to colour + label from one table per module | U02 |
| `MoneyDisplay`, `MoneyInput` | en-IN currency display; paise-safe input | U03 |
| `DateDisplay`, `DatePicker` | Workspace time zone aware | U03 |
| `DataTable` | Columns, sort, filters in URL, keyset pagination, row selection, empty/loading/error states | U13 |
| `FilterBar` | Search box + filter chips bound to URL params | U13 |
| `RecordLink` | Link to any entity by type and ID | U13 |
| `ClientPicker`, `ContactPicker`, `MemberPicker`, `ProjectPicker` | Searchable comboboxes | U13, U17 |
| `ActivityTimeline` | Notes, meetings, calls, tasks and system events on a record | U16 |
| `RichTextEditor`, `RichTextView` | Tiptap with an allow-listed node set | U16 |
| `TaskList`, `TaskBoard`, `TaskDrawer`, `TaskTimerButton` | Tasks everywhere | U18, U19 |
| `ProgressMeter` | Milestone and project progress | U17 |
| `LineItemsEditor` | Shared by quotations, scopes and invoices: catalog picker, quantity, rate, discount, SAC, GST, live totals | U22 |
| `TotalsPanel` | Taxable value, CGST/SGST or IGST, total, paid, balance | U22 |
| `DocumentPreview` | Live draft preview and issued PDF view | U22 |
| `SignaturePanel` | Typed name, consent, sign | U24 |
| `PaymentDetails` | UPI QR (with amount) and bank details | U28 |
| `FileUploader`, `FileList` | Upload with progress, visibility toggle, release-on-payment lock | U34 |
| `MessageThread` | Portal and studio messages | U36 |
| `NotificationBell`, `NotificationList` | | U37 |
| `CommandPalette` | Global search and quick actions (⌘K / Ctrl K) | U38 |
| `KpiCard`, `MiniChart` | Dashboard | U39 |
| `LimitBanner`, `UpgradePrompt` | Entitlement limits | U10 |
| `ReadOnlyBanner` | Locked documents, lapsed plans | U10 |
| `ConfirmDialog` | Destructive or irreversible actions; type-to-confirm variant | U02 |
| `CustomFieldsForm`, `CustomFieldsView` | | U42 |

### 4.3 Standard page states

Every page and component handles these. A unit lists only the extra states specific to it.

| State | Behaviour |
|---|---|
| **Loading** | Skeleton in the shape of the content, streamed with Suspense. No full-page spinners |
| **First-run empty** | What this page is for, in one sentence, and one primary action |
| **Filtered empty** | "Nothing matches these filters" and a Clear filters button |
| **Populated** | The normal view |
| **Error** | Inline card: what failed, Try again, request ID. Unexpected errors hit the route's error boundary |
| **Not found or no access** | The same 404 page in both cases |
| **Limit reached** | `LimitBanner`; the create action is disabled with the reason |
| **Read-only** | `ReadOnlyBanner` saying why (issued, signed, plan lapsed); inputs disabled |
| **Saving** | Button shows progress; double submit blocked; on failure the input is kept and the error shown |
| **Offline or network failure** | Toast "You're offline — nothing was saved"; no data lost from the form |
| **Unsaved changes** | Leaving a dirty form asks for confirmation |

### 4.4 Navigation

**Studio sidebar** (Owner and Admin; items hidden when the role or plan doesn't allow them):

| Group | Items |
|---|---|
| — | Dashboard · My work |
| CRM | Clients · Leads |
| Sales | Catalog · Price cards · Quotations · Contracts · Scopes of work |
| Work | Projects · Tasks |
| Money | Invoices · Payments · Expenses |
| — | Docs |
| Footer | Settings · account menu (workspace switcher, profile, sign out) |

**Member:** My work · Projects · Tasks · Clients (their projects' clients) · Docs (their projects).
**Top bar:** breadcrumbs · search (⌘K) · notifications · help.
**Portal:** Home · Projects · Documents · Invoices · Messages (each shown only when that client's settings allow it).

### 4.5 URL map

| Path | Page |
|---|---|
| `/auth/sign-up`, `/auth/check-email`, `/auth/verify`, `/onboarding` | Sign-up and workspace setup (U07) |
| `/auth/login`, `/auth/forgot-password`, `/auth/update-password`, `/auth/error` | Sign-in and password reset (U08) |
| `/auth/callback`, `/auth/confirm` | Auth route handlers |
| `/invite/[token]` | Invite acceptance (U11, U14) |
| `/d/[token]` | Public quotation (U23) |
| `/p/[token]` | Public price card (U25) |
| `/w/[handle]/dashboard`, `/my-work` | U09, U18, U39 |
| `/w/[handle]/clients`, `/clients/[id]` | U13 |
| `/w/[handle]/leads`, `/leads/[id]` | U15 |
| `/w/[handle]/catalog`, `/price-cards`, `/quotes`, `/contracts`, `/scopes` (+ `/[id]`) | U21–U26 |
| `/w/[handle]/projects`, `/projects/[id]`, `/tasks` | U17–U20 |
| `/w/[handle]/invoices`, `/payments`, `/expenses` (+ `/[id]`) | U27–U33 |
| `/w/[handle]/docs` | U34 |
| `/w/[handle]/settings/*` | U12 and later |
| `/w/[handle]/portal`, `/portal/projects/[id]`, `/portal/documents`, `/portal/invoices/[id]`, `/portal/messages` | U14, U35 |

### 4.6 Interaction conventions

- **Create** opens a sheet (drawer) for small records (contact, note, task, payment) and a full page for documents.
- **Save** is explicit for documents and forms; task status and board moves save immediately (optimistic, rolled back on failure).
- **Destructive or irreversible** actions (issue invoice, void payment, cancel, delete workspace) use `ConfirmDialog` and say exactly what will happen. Deleting a workspace uses type-to-confirm.
- **Shortcuts:** ⌘K / Ctrl K search; `Esc` closes drawers; `?` lists shortcuts.
- **Toasts** confirm completed actions in a few words; errors that need action stay on the page.
- **Copy:** plain, sentence case, Indian English, `₹1,23,456.00`, dates like `12 Nov 2026`. Buttons say what they do ("Issue invoice", not "Submit").
---

## 5. Testing and quality

### 5.1 Test layers

| Layer | Tool | What it covers | Where |
|---|---|---|---|
| Unit | Vitest | `domain/` rules: money, GST, numbering, state machines, schedules, working hours, permissions predicates, validators | Next to the code, `*.test.ts` |
| Component | Vitest + React Testing Library | Shared components with behaviour: `LineItemsEditor`, `MoneyInput`, `DataTable`, `TaskTimerButton`, forms | Next to the component |
| Database | Vitest against the DEV project (`pnpm db:test`). Queries run as each signed-in actor through supabase-js with the publishable key; the admin client only creates fixtures | Security policies for every table, trusted functions, constraints, triggers, cached totals | `tests/rls/` |
| Integration | Vitest against the DEV project | Use cases end to end with a real database: issue invoice, record payment, sign scope | `modules/*/application/*.int.test.ts` |
| End-to-end | Playwright + axe | User journeys through the browser, one spec per page or flow, with an accessibility scan | `tests/e2e/<module>/` |
| Manual | Checklist in the PR | What automation can't check well: PDF look, emails in a real inbox, UPI QR scanning, phone layout | PR description |

### 5.2 What each kind of change needs

| Change | Required |
|---|---|
| Pure rule in `domain/` | Unit tests covering every branch and boundary |
| New or changed table | Database tests: the full matrix in §5.3, constraints, triggers |
| Trusted database function | Database tests: allowed roles, refused roles, bad input, idempotency |
| Use case | Integration test for the success path and each expected failure |
| Server action | Covered through its use case, plus one end-to-end path |
| New page | End-to-end: main path, one failure path, permission check, axe scan, 360 px viewport |
| Shared component | Component test, plus its gallery entry |
| Money, tax or numbering | Unit tests **and** an integration test that compares stored totals to recomputed ones |
| Background job | Integration test with Inngest's test helpers: runs once, safe to run twice, failure marks the record |
| Email | Template renders; end-to-end test reads the email from the capture outbox (§2.12) |
| Bug fix | A test that failed before the fix |

### 5.3 Database security test matrix

Every table gets these checks, written as Vitest tests in `tests/rls/`, signed in as each actor through supabase-js against DEV, using test users created by the fixtures (§5.4):

| Actor | Must see | Must not see or change |
|---|---|---|
| Anonymous | Nothing | Everything |
| Outsider (member of another workspace) | Nothing in this workspace | Everything here |
| Owner | All rows here | Rows of other workspaces |
| Admin | As the matrix in §3.5 | Owner-only actions |
| Member on the project | Rows of their projects, their own rows | Other projects; manager-only tables |
| Member not on the project | Their own rows only | That project's rows |
| Client A | Their own client's visible, non-draft rows | Drafts; internal rows; client B's rows; anything when the portal setting is off |
| Client B (same workspace) | Their own | Client A's rows |

For each actor: select, insert, update and delete are tried and the result asserted. A pattern file, `tests/rls/_template.test.ts`, is written in U04 and copied for each table.

### 5.4 Test data

- A fictional demo workspace ("Meraki Studio") is created in DEV by a fixture script, for exploration only. Tests never rely on it.
- `tests/fixtures/factories.ts` creates workspaces, users, clients and documents through the admin client, **only against the DEV project** (it refuses to run unless the URL matches `TEST_SUPABASE_URL` in `.env.test.local`). Each run's records carry a run ID and are deleted afterwards. The two fixed users in `.env.test.local` stay for the existing cross-tenant tests.
- Each end-to-end test creates its own workspace, so tests run in parallel and never share state.
- Time: tests that depend on "today" set a fixed clock. Time-zone tests run the process in UTC and assert IST behaviour, including the 18:30 UTC day boundary.
- Money tests use table-driven cases with expected paise, including rounding edges (0.5 paise up), odd tax splits and zero-rate lines.

### 5.5 End-to-end conventions

- Sign in through a helper that uses email + password for speed. Separate specs cover Google (manual) and the email link. Auth links and codes come from Supabase's admin `generateLink` in the test setup (A-16), so no inbox is needed; app emails are read from the capture outbox. Real delivery is a manual check.
- Find elements by role and accessible name. Use `data-testid` only where there's no accessible handle.
- Each spec ends with an axe scan of the page it covers; serious or critical issues fail the test.
- Critical journeys also run at a 360 × 800 viewport.
- On failure, keep a trace and screenshot as CI artifacts.

### 5.6 CI pipeline (GitHub Actions)

| Trigger | Steps |
|---|---|
| Every PR | Install → typecheck → lint (incl. boundary rules) → unit and component tests → apply the branch's migrations to DEV → database tests → integration tests → `next build` → end-to-end tests for changed modules plus the smoke suite → `pnpm audit` |
| Nightly on `main` | Full end-to-end suite, both viewports |
| Merge to `main` | Deploy to Vercel preview/staging; apply migrations to the staging Supabase project |
| Release tag | Manual approval → migrations to production → production deploy → smoke test against production |

A PR can't merge with a failing step. The smoke suite: sign up → create client → create and issue invoice → open the portal as the client.

### 5.7 Definition of done (every unit)

- [ ] Every acceptance criterion in the unit is met and shown by a test or a recorded manual check.
- [ ] All required tests (§5.2) written and passing in CI.
- [ ] Every new table has security enabled and the full §5.3 matrix.
- [ ] Standard page states (§4.3) handled on every new page; axe clean; works at 360 px.
- [ ] No business rule exists in two places. No lint boundary violations.
- [ ] Errors follow §2.9; no swallowed errors; no false success.
- [ ] Analytics events in the unit are sent, with IDs only.
- [ ] Docs updated in the same PR: the module's `docs/domains/<module>.md`, ADRs for new decisions, `.claude/rules/` if a convention was added, `README.md` / `.env.example` for new commands or variables, and `STATE.md`.
- [ ] PR description lists files changed, migrations, test results (passed / failed / not run), manual checks done, and deviations from this plan.

### 5.8 Manual checks

Each unit lists its manual checks. Record the result of each in the PR description as ✓, ✗ (with a note) or "not done" (with a reason). The ones that come up repeatedly:

- PDFs: open in a browser and in a phone viewer; ₹ symbol, Indian number grouping, GST lines, page breaks on long documents.
- Emails: arrive in Gmail and Outlook, not spam; links work; PDF attached; reply goes to the studio.
- UPI QR: scans in GPay, PhonePe and Paytm and fills the right payee, amount and note.
- Phone layout: portal on a real Android phone in Chrome.

---

## 6. Build order

### 6.1 Units

Status lives in `STATE.md`, not here. **Core** units (U00–U39) are the five-week beta scope. **Complete** units (U40–U47) come before paid launch.

| ID | Unit | Size | Depends on | Week |
|---|---|---|---|---|
| **Phase 1** | **Foundations** | | | **1** |
| U00 | Repo, instructions and docs | S | — | 1 |
| U01 | Scaffold, toolchain and CI | M | U00 | 1 |
| U02 | Design system and UI primitives | M | U01 | 1 |
| U03 | Core libraries | M | U01 | 1 |
| U04 | Database foundations and security test harness | S | U01 | 1 |
| U05 | Email and background jobs | S | U03 | 1 |
| **Phase 2** | **Identity and workspace** | | | **1** |
| U06 | Identity data and trusted operations | M | U04 | 1 |
| U07 | Sign-up and workspace setup (PG-01) | M | U02, U05, U06 | 1 |
| U08 | Sign-in, password reset and landing (PG-02) | M | U07 | 1 |
| U09 | App shell, navigation and first-run dashboard | M | U08 | 1 |
| U10 | Plans and limits (entitlements) | M | U06 | 1 |
| U11 | Team and member invites | M | U09, U10 | 1 |
| U12 | Settings | L | U09 | 1 |
| **Phase 3** | **CRM and portal foundation** | | | **2** |
| U13 | Clients and contacts | M | U12 | 2 |
| U14 | Client portal foundation and access | M | U11, U13 | 2 |
| U15 | Leads | M | U13 | 2 |
| U16 | Notes, meetings, calls and timeline | M | U13 | 2 |
| **Phase 4** | **Projects and work** | | | **2** |
| U17 | Projects and milestones | M | U13, U14 | 2 |
| U18 | Tasks, to-dos and My work | L | U16, U17 | 2 |
| U19 | Task timer and time records | M | U18 | 2 |
| U20 | Reviews and approvals | M | U18 | 2 |
| **Phase 5** | **Sales documents** | | | **3** |
| U21 | Service catalog and packages | S | U12 | 3 |
| U22 | Document engine: GST, totals, numbering, PDFs, share links | L | U21 | 3 |
| U23 | Quotations | M | U15, U22 | 3 |
| U24 | Contracts and e-signature | M | U14, U22 | 3 |
| U25 | Price cards and package requests | M | U15, U21, U22, U24 | 3 |
| U26 | Scopes of work | L | U17, U24 | 3 |
| **Phase 6** | **Billing and finance** | | | **4** |
| U27 | Invoices: draft and issue | L | U22, U17 | 4 |
| U28 | Sending invoices and the portal invoice view | M | U27, U14 | 4 |
| U29 | Raising invoices from schedules, quotations, time and expenses; retainer invoices | M | U26, U27 | 4 |
| U30 | Payments ledger | M | U27 | 4 |
| U31 | Credit notes | S | U30 | 4 |
| U32 | Expenses | M | U30, U17 | 4 |
| U33 | Payment reminders | S | U28, U30 | 4 |
| **Phase 7** | **Portal, files and messages** | | | **5** |
| U34 | Files and the Docs hub | M | U27, U24 | 5 |
| U35 | Portal completion | M | U20, U28, U34 | 5 |
| U36 | Project messages | M | U35 | 5 |
| **Phase 8** | **Search, notifications, dashboard** | | | **5** |
| U37 | Notifications centre and preferences | M | U36 | 5 |
| U38 | Global search | M | U34 | 5 |
| U39 | Dashboard and progress metrics | M | U30, U20 | 5 |
| **Beta gate** | §6.3 | | | **end of 5** |
| **Phase 9** | **Complete MVP** | | | **after 5** |
| U40 | Recurring retainer invoices | M | U29, U33 | — |
| U41 | Time adjustment requests (if confirmed, A-12) | S | U19 | — |
| U42 | Custom fields (top plan) | L | U13, U17 | — |
| U43 | Calendar view | S | U39 | — |
| U44 | Import and export | M | U34 | — |
| U45 | Audit log viewer | S | U37 | — |
| U46 | FlowDesk subscription billing | L | U10 | — |
| U47 | Launch hardening | L | all | — |

### 6.2 Critical path

`U00 → U01 → U04 → U06 → U07 → U08 → U09 → U12 → U13 → U17 → U22 → U24 → U26 → U27 → U30 → U35 → beta`

Units off this path (U02, U03, U05, U10, U15, U16, U21, U25, U31–U33, U36–U38) can slip a day without moving the beta, as long as their dependents wait for them.

### 6.3 Beta gate (end of week 5)

Before the first real studio uses FlowDesk:

- [ ] A test studio has run the main journey (§1.3) end to end on staging: lead → quotation → contract and scope signed in the portal → project → tasks timed and approved → advance invoice issued → payment recorded → balance invoice → paid.
- [ ] All core units Done in `STATE.md`, with CI green on `main`.
- [ ] Database security tests cover every table; the cross-tenant test suite passes.
- [ ] The CA has reviewed a sample tax invoice, retainer invoice and credit note (A-13), and changes are made.
- [ ] Production Supabase (Pro, Mumbai): backups on, a restore tested on a copy.
- [ ] Resend domain verified (SPF, DKIM, DMARC); auth emails use custom SMTP (the `[auth.email.smtp]` block in `supabase/config.toml`, and the `supabase/templates/` files on staging and production, deferred from U05). Inngest app keys and `RESEND_API_KEY`, `EMAIL_FROM` set in Vercel.
- [ ] Sentry and PostHog receiving events from production, with PII scrubbed. Sentry's project, DSN (in Vercel) and source-map upload are set up here, deferred from U01b (`STATE.md`, 2026-11-29).
- [ ] Terms of Service and Privacy Policy pages live and linked from sign-up.
- [ ] Turnstile on (deferred from U07a): Cloudflare site created, Supabase Auth CAPTCHA (Turnstile) on in staging and production with its secret, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` set in Vercel. Before switching it on, every Supabase Auth call that CAPTCHA covers sends a token, not just sign-up and the sign-in link (password sign-in, forgot password, resend).
- [ ] Sessions end after 30 days without use (PG-02 SI-AS-02, deferred from U08a): `inactivity_timeout = "720h"` from `supabase/config.toml` set on staging and production (a paid-plan setting on hosted Supabase). DEV keeps the default.
- [ ] With custom SMTP on DEV or staging, run `pnpm test:e2e` once with `E2E_AUTH_EMAIL=true` so the sign-up page's own email sends are tested (deferred from U07a).
- [ ] Beta studios are on a plan assigned by hand (U10); no payment collection yet.
---

## 7. Units

Each unit has the same parts: **Goal · Scope · Data · Rules · Permissions · Screens and components · States · Acceptance · Tests · Analytics · Prompts**. Rule and acceptance IDs are stable; reference them in prompts, tests and commits. Where a page spec (PG-xx) already defines rules and acceptance criteria, the unit points to them instead of repeating them.

### U00 — Repo, instructions and docs
`Phase 1 · Week 1 · S · Depends on: — · Sources: how-we-build.md Parts 2–4`

**Goal.** The repo exists with the instruction layer in place, so every later session starts with the right context.

**Scope.**
- Create the private repo `uniflexlabs-droid/flowdesk`. Run `create-next-app` (TypeScript, ESLint, Tailwind, App Router, no `src/` directory, import alias `@/*`) and commit it untouched, so Next.js's own `AGENTS.md` exists. *(Done: repo, scaffold and `AGENTS.md` exist; see §0.6.)*
- Protect `main`: PRs only, CI must pass (CI arrives in U01).
- Update the existing `CLAUDE.md` (keep it under 150 lines; it already imports `@AGENTS.md`, as line 1 must). Align its rule on the secret-key client with §2.6 (it currently names `server/jobs` and `server/webhooks`, which don't exist in this layout), its folder map with §2.3, and its test commands with §5.1. Sections: what FlowDesk is (3 lines) · stack · commands · folder map · **hard rules** (below) · how to work (the loop in §0.2) · how to talk (one question with a recommendation; report exactly what ran).
- Copy in `docs/product/project-doc.md`, `docs/product/pages/01-signup-and-workspace-setup.md` (PG-01), `02-sign-in-and-invites.md` (PG-02), `docs/product/pricing-and-entitlements.md`, `docs/how-we-build.md`, and this plan as `docs/implementation/mvp-plan.md` *(all in place)*.
- Update `project-doc.md` so its scope sections match §1.4–§1.7 of this plan (module structure, timesheets/timer in scope, Deals out, price cards in).
- Write `docs/STATE.md` (under 60 lines), recording §0.6 as the starting point: current unit, unit status table (U07 and U08 *Partly built*), decisions answered since this plan, open questions, last verified state, next unit.
- ADRs in `docs/decisions/`: 0001 stack · 0002 modular monolith and module boundaries · 0003 tenant isolation by database policy · 0004 money, tax and number representation · 0005 Supabase Auth and sign-in methods · 0006 MVP scope and what's post-MVP · 0007 identity table names · 0008 tests against hosted DEV. Files are `docs/decisions/ADR-NNNN-<name>.md`.
- Skills: `.claude/skills/build-slice/SKILL.md` (the loop in §0.2 and the template in §0.4) and `.claude/skills/new-migration/SKILL.md` (§3.1 conventions, §3.2 patterns, §5.3 matrix).
- `.claude/settings.json`: deny reading `.env*`; a hook that blocks edits to migration files already on `main`.
- Install Supabase's agent skills (`npx skills add supabase/agent-skills`) *(done: `.agents/skills/`, `.claude/skills/`, `skills-lock.json`)* and add `.mcp.json` for the Supabase MCP server (DEV/staging, read-only).

**Hard rules for `CLAUDE.md`:**
1. Every table has `workspace_id` and database security enabled in the migration that creates it, with tests.
2. Use the user-scoped Supabase client. The admin client only where §2.6 allows.
3. Money in paise, rates in basis points, quantities in thousandths. No floats for money.
4. Business rules live in `domain/`, once.
5. Import other modules only through their `index.ts`.
6. Never edit a migration that has reached `main`.
7. Never report a test as passing that didn't run.
8. Never read `.env` files or print secrets.
9. Plan limits are checked by feature key, never by plan name. Client-facing actions are never gated.
10. Issued and signed documents never change.
11. No new runtime dependency without asking.

**Acceptance.**
- U00-AC-01 All files above exist; `CLAUDE.md` is under 150 lines and starts with `@AGENTS.md`.
- U00-AC-02 A fresh Claude Code session asked "what's next?" names U01 from `STATE.md`.
- U00-AC-03 Editing a committed migration through Claude Code is blocked by the hook.

**Tests.** Manual: U00-AC-02 and U00-AC-03.

**Prompts.** One.

---

### U01 — Scaffold, toolchain and CI
`Phase 1 · Week 1 · M · Depends on: U00 · Sources: §2.1–§2.4, §5.6`

**Goal.** A project where type checks, lint, all four test layers and the build run locally and in CI.

**Scope.**
- TypeScript `strict` plus `noUncheckedIndexedAccess`. ESLint flat config with the boundary rules from §2.4, Prettier.
- Vitest (node environment for `domain/`, jsdom for components), Playwright (web server = `next build && next start`), database tests in Vitest (`tests/rls/`, exists) against DEV.
- `supabase/config.toml` (exists) as the record of auth settings: site URL, redirect URLs, email confirmation on. Applied to DEV and staging with `supabase config push`.
- `lib/env.ts`: Zod schema for every variable; the app refuses to start when one is missing. `.env.example` and `.env.test.example` (both exist; extend them).
- Scripts: `dev`, `build`, `typecheck`, `lint`, `test`, `test:int`, `db:test`, `test:e2e`, `db:types` (`dev`, `build`, `typecheck`, `lint`, `test`, `db:test`, `db:types` exist). No `db:reset`: there is no local database, and DEV is never reset.
- Sentry initialised (server and client) with PII scrubbing, off without a DSN. No product events yet. The Sentry project, DSN and source maps wait for the beta gate (`STATE.md`, 2026-11-29).
- GitHub Actions per §5.6. Vercel project with functions in `bom1`; preview deployments per PR. Supabase staging project (Mumbai) linked for migrations.
- The root page `/` redirects to `/auth/login` (today it shows a token check page; that content moves to the styleguide in U02).

**Not in this unit.** Design tokens (U02), app libraries (U03), any tables (U04).

**Acceptance.**
- U01-AC-01 A PR runs every CI step in §5.6 and passes.
- U01-AC-02 A file in `modules/a` importing `modules/b/data/x` fails lint.
- U01-AC-03 Starting the app with a required variable missing fails with a message naming it.
- U01-AC-04 A preview deployment is served from `bom1`.

**Tests.** A sample unit test, component test, database test and Playwright test, each proving its layer runs in CI. A lint fixture for U01-AC-02.

**Prompts.** a) toolchain and test runners · b) CI, Vercel and Supabase staging.

---

### U02 — Design system and UI primitives
`Phase 1 · Week 1 · M · Depends on: U01 · Sources: §4.1–§4.3, DESIGN.md, final design (docs/design/flowdesk-workspace-prototype.html)`

**Goal.** FlowDesk's look, as reusable components that every later unit uses.

**Scope.**
- Tokens from §4.1 as CSS variables in Tailwind's `@theme`. Geist and Geist Mono through `next/font`.
- `shadcn` initialised with **Base UI** and the **Nova** preset, then restyled to the tokens: ink pill primary button, outline pill, ghost, small and large sizes; inputs with 10 px radius and 1.5 px border; the lilac active pill for navigation.
- Primitives and patterns marked U02 in §4.2. Primitives in `components/ui/`, patterns in `components/flowdesk/`. Work through the `DESIGN.md` §0 checklist and tick it.
- A gallery at `/styleguide` (`app/(dev)/styleguide/page.tsx`, `notFound()` in production, per `DESIGN.md` §1.6) showing every component in every state, including disabled, loading and error.

**Rules.**
- DS-01 Components use tokens only; no hex values in component code.
- DS-02 Status colours always come with a text label (§2.18).
- DS-03 Motion respects `prefers-reduced-motion`.

**Acceptance.**
- U02-AC-01 Every component in §4.2 marked U02 is in the gallery with all its states.
- U02-AC-02 The gallery passes axe with no serious or critical issues.
- U02-AC-03 Dialogs and menus work by keyboard alone and return focus when closed.
- U02-AC-04 Buttons, pills, inputs and the navigation pill match the final design side by side.

**Tests.** Component: `ConfirmDialog` (type-to-confirm disables the button until the text matches), `StatusPill` (mapping table). End-to-end: gallery axe scan; keyboard path through Dialog, Sheet, DropdownMenu. Manual: U02-AC-04 against design screenshots.

**Prompts.** a) tokens, fonts, primitives · b) patterns and gallery.

---

### U03 — Core libraries
`Phase 1 · Week 1 · M · Depends on: U01 · Sources: §2.6–§2.10, §2.15`

**Goal.** The shared building blocks for errors, money, dates, validation, logging and analytics, fully tested before anything depends on them.

**Scope.**
- `lib/result.ts`, `lib/errors.ts`: `Result`, `AppError`, codes and helpers (§2.9).
- `lib/logger.ts` (structured JSON with request ID); request ID created in `proxy.ts`.
- `lib/money.ts`: paise arithmetic, rounding half away from zero, BigInt multiplication, `formatINR`, `parseINR` ("1,23,456.50" → 12345650).
- `lib/dates.ts`: today in a time zone, `isOverdue(dueDate, tz, now)`, financial year of a date and its label, display formats.
- `lib/validators.ts`: GSTIN (format, state code, check character), PAN, IFSC, UPI ID, PIN code, Indian phone.
- `lib/analytics.ts`: PostHog server client; `track(event, { workspaceId, userId, ...props })`. In development and tests it throws if a property looks like an email or phone number.
- `lib/server.ts` and `lib/client.ts` exist; add `lib/admin.ts` (`server-only`).
- Components: `MoneyDisplay`, `MoneyInput`, `DateDisplay`, `DatePicker`.

**Rules.**
- LB-01 No module formats money or dates itself; it calls `lib/money` and `lib/dates`.
- LB-02 `isOverdue` is false on the due date and true from the next day, in the workspace's time zone.

**Acceptance.**
- U03-AC-01 Money: table-driven tests for rounding, large values, negatives (credit notes), parsing and formatting with Indian grouping.
- U03-AC-02 Dates: an invoice due 12 Nov is not overdue at 23:59 IST on 12 Nov and is overdue at 00:00 IST on 13 Nov, with the process running in UTC.
- U03-AC-03 Validators accept real-format examples and reject a GSTIN with a wrong check character or a state code that doesn't exist.
- U03-AC-04 `MoneyInput` never produces a float; pasting "₹1,23,456.5" gives 12345650 paise.

**Tests.** Unit tests for every function above; component tests for `MoneyInput` and `DatePicker`.

**Prompts.** a) libraries and their tests · b) money and date components.

---

### U04 — Database foundations and security test harness
`Phase 1 · Week 1 · S · Depends on: U01 · Sources: §3.1, §3.2, §5.3`

**Goal.** The shared database pieces and the tests that keep every later table secure.

**Scope.**
- First migration: extensions `pg_trgm`, `citext`, `pgcrypto`. Helpers live in the existing schema `private` (Q-02), which already holds `private.set_updated_at()`. `private.assert_entity` moves to U16, the first unit with a polymorphic link.
- `audit_log` (append-only, enforced by a trigger; written only through `public.write_audit(...)` by staff, actor always the caller, and `public.write_audit_system(...)` by the secret key; no read policy until U45).
- `rate_limits` table (hashed keys; no `workspace_id`, a recorded exception) and `public.rate_limit_hit(key, window_seconds, max_hits)`, secret key only; wrapper `lib/rate-limit.ts`.
- `tests/rls/rls-enabled.test.ts`: fails if any table in `public` has security disabled. It calls a database function that lists such tables, executable only by `service_role`, through the admin client.
- `tests/rls/_template.test.ts` implementing the §5.3 matrix, with actor helpers added to `tests/rls/helpers.ts` and the fixtures in `tests/fixtures/factories.ts`.

**Acceptance.**
- U04-AC-01 Adding a table without enabling security makes `db:test` fail.
- U04-AC-02 The rate limiter allows `max_hits` calls in a window and refuses the next.
- U04-AC-03 Nobody can update or delete audit rows, including the workspace Owner.

**Tests.** Database: the three criteria above.

**Prompts.** One.

---

### U05 — Email and background jobs
`Phase 1 · Week 1 · S · Depends on: U03 · Sources: §2.11, §2.12`

**Goal.** Reliable email and background work, testable locally.

**Scope.**
- Inngest client, `/api/inngest` route, local dev server in `pnpm dev`.
- `EmailSender` port; Resend adapter; capture adapter writing to `tests/.outbox/`. Chosen by environment.
- React Email base layout (studio name, FlowDesk footer, plain-text version) and the `email/send` job with an idempotency key.
- Supabase Auth email templates (confirm sign-up, sign-in link, reset password, change email) branded and stored in the repo; staging and production configured to send through Resend SMTP. *As built: neither project exists yet, so the SMTP switch moved to the beta gate (§6.3) with the SMTP block ready in `config.toml`; DEV gets the templates by pasting them into the dashboard (`docs/specs/U05-email-background-jobs.md`). Also built: the daily `rate_limits` sweep (U04 follow-up), and `proxy.ts` skips `/api/inngest`.*

**Rules.**
- EM-01 App code never calls Resend directly; it emits `email/send` or uses `EmailSender`.
- EM-02 The same idempotency key never sends twice.

**Acceptance.**
- U05-AC-01 A test email sent in development appears in the capture outbox with HTML and plain text.
- U05-AC-02 Sending twice with one idempotency key delivers one email.
- U05-AC-03 A failing send retries, then is reported to Sentry.

**Tests.** Integration: U05-AC-01–03 using Inngest's test helpers.

**Prompts.** One.

---

### U06 — Identity data and trusted operations
`Phase 2 · Week 1 · M · Depends on: U04 · Sources: PG-01 §6–§7, PG-02 §2, §4, §5.4, §7`

**Goal.** Accounts, workspaces, memberships and invitations, secured by the database, with the two trusted operations every other flow depends on.

**Data.**
- `profiles` — created by a trigger on new auth users (name from sign-up metadata or Google); `last_workspace_id`.
- `workspaces` — `name`, `handle citext unique`, `kind` (`business`/`freelancer`, exists), `team_size_band`, `time_zone` (default `Asia/Kolkata`), `currency` (`INR`), `created_by`, `deleted_at`, `purge_after`.
- `workspace_handle_history` — old handles that redirect.
- `reserved_handles` — seeded (§2.19 item 5).
- `workspace_members` (exists) — `workspace_id`, `user_id`, `role` (`owner`/`admin`/`member`/`client`), `client_id` (required for `client`, else null; the foreign key is added in U13), `job_title`. One row per user per workspace. One Owner per workspace (partial unique index).
- `invitations` — `kind` (`member`/`client`), `email citext`, `role`, `client_id`, `contact_id`, `job_title`, `token_hash`, `status`, `invited_by`, `sent_at`, `expires_at`, `accepted_by`, `accepted_at`. One pending invite per email, kind and workspace.
- Helper functions from §3.2.
- Trusted functions: `create_workspace(name, kind, team_size_band, full_name)` (exists as `create_workspace(name, kind)`; extended here); `accept_invitation(token)`; `set_last_workspace(workspace_id)`.

**Rules.** PG-01 SU-BR-01–08 and PG-02 SI-BR-01–11, plus:
- ID-01 `create_workspace` makes the workspace and the Owner membership together, or neither. Calling it again when the caller already owns a workspace returns that workspace (SU-AC-06).
- ID-02 Handles are generated from the name (lowercase, hyphens), never reserved, and suffixed when taken.
- ID-03 `accept_invitation` checks: token matches a pending, unexpired invite; the caller's verified email equals the invited email; for member invites, a seat is available (from U10; until then always true). It creates the membership and marks the invite accepted together. Repeating it returns the existing membership.
- ID-04 Memberships and invitations have no direct insert or update policies; changes happen only through trusted functions or manager use cases that call them.

**Permissions.** Members of a workspace can read its row and its staff memberships. A client can read only their own membership. Invitations are readable by Owner and Admin only.

**Also in this unit.** `lib/auth/guards.ts`: `requireUser`, `requireMember(handle, { roles })`, `requireClient(handle)`, handle-history redirect; `modules/identity/domain/landing.ts` implementing PG-02 §4 (replacing the landing logic in `lib/auth/post-auth.ts`).

**Acceptance.** SU-AC-05, SU-AC-06, SU-AC-10 and SI-AC-08, SI-AC-11 at the database level, plus:
- U06-AC-01 A user can't insert a membership or set their own role by any direct query.
- U06-AC-02 A reserved or taken handle is never assigned.
- U06-AC-03 `resolveLanding` returns the right destination for every row of PG-02 §4.

**Tests.** Database: §5.3 matrix for each table; both trusted functions with allowed and refused callers, expired and reused tokens, wrong email; handle generation (it runs only inside `create_workspace`, so it is tested there, not as a TypeScript unit). Unit: `resolveLanding`.

*As built (U06a, `docs/specs/U06a-identity-data.md`): `reserved_handles` lives in schema `private` (third recorded exception to the tenant column, founder 2026-12-03). `create_workspace`'s two new arguments default to null so existing callers work until U07. A trigger refuses reserved handles and other workspaces' past handles on every write. Invitations are made by a test fixture until U11 and U14. As built (U06b, `docs/specs/U06b-guards-landing.md`): `resolveLanding` and `workspaceLandingPath` live in `modules/identity/domain/landing.ts` and take a `next` already passed through `safeNext` (domain code can't import `lib/auth`). `lib/auth/post-auth.ts` is not switched yet: the `/w/[handle]` routes arrive in U09, so U08b wires `resolveLanding` in. An old handle redirects to `/w/<new-handle>` (lib can't import modules), whose root page sends each role on (U09); the guard's lookup is `loadMembership(supabase, userId, handle)`.*

**Prompts.** a) tables, policies, trusted functions, database tests · b) `lib/auth/guards.ts`, landing rules, unit tests.

---

### U07 — Sign-up and workspace setup
`Phase 2 · Week 1 · M · Depends on: U02, U05, U06 · Sources: PG-01 (all)`

**Goal.** A new studio goes from the sign-up page to its dashboard in under a minute.

**Scope.** Everything in PG-01: `/auth/sign-up` with Google, email + password and email sign-in link; Turnstile; `/auth/check-email` with resend cooldown (and `/auth/verify` for the 6-digit code); `/auth/callback` and `/auth/confirm`; `/onboarding` with name, workspace type, workspace name and the optional team-size band (Business only); resume at setup (SU-BR-07); neutral duplicate-email message.

**Screens and components.**

| Route | Contents | Components |
|---|---|---|
| `/auth/sign-up` | Method buttons, email, password, consent line, link to sign in | Button, Input, segmented layout from the sign-in design |
| `/auth/check-email` | Address, Resend (60 s cooldown), Use a different email | |
| `/onboarding` | Your name · Business / Freelancer with descriptions · Workspace name · Team size (Business only) · Create workspace | SegmentedControl, Input |

**States.** Link expired; Google cancelled; email already registered (neutral message); creation failed with nothing saved; signed-in user with a workspace opening `/auth/sign-up` (redirect). See PG-01 §8.

**Acceptance.** PG-01 SU-AC-01 to SU-AC-11.

**Tests.**
- End-to-end: email + password sign-up → confirmation link from `generateLink` (§5.5) → setup → dashboard; sign-in-link sign-up; abandon after confirming and resume at setup; duplicate email shows the neutral message and sends no account email; double-click Create makes one workspace; team size only appears for Business; axe; 360 px.
- Manual: Google sign-up with a real account; branded emails in Gmail.

**Analytics.** `signup_started` (method), `account_created` (method), `workspace_created` (kind, team size band).

**Prompts.** a) sign-up, check email, auth route handlers · b) workspace setup and resume.

*As built (U07a, `docs/specs/U07a-sign-up-auth-routes.md`): sign-up asks for the method only; nothing is created from user metadata, and anyone without a membership lands on `/onboarding`. Turnstile is built behind `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and off until the beta gate (founder, 2026-12-05). Auth rate limits are in `lib/auth/rate-limits.ts`. `account_created` is sent server-side with the user ID only (`track()` takes `userId` without a workspace); the method is saved as `signup_method` in user metadata at sign-up, because a new link sign-up confirms through the same `signup` email as a password one. `signup_started` waits for a browser analytics client. DEV has no custom SMTP, so end-to-end tests make new accounts with `generateLink` and submit a new address on the page only with `E2E_AUTH_EMAIL=true`.*

*As built (U07b, `docs/specs/U07b-workspace-setup.md`): `/onboarding` asks Your name, type (no default), workspace name and Business-only team size, and calls `createWorkspace` in `modules/identity/server.ts`, which sends `workspace_created` only when it made the workspace. Workspace names are 2–60 in the schema, `create_workspace` and a `not valid` table check (migration `u07_workspace_name_60`); older rows keep up to 80. Time zone stays the `Asia/Kolkata` default, not the browser's (deviation from PG-01 SU-AS-01; editable in U12). Landing stays `/dashboard` until U09. Modules gained `server.ts` (decision 2026-12-05).*

---

### U08 — Sign-in, password reset and landing
`Phase 2 · Week 1 · M · Depends on: U07 · Sources: PG-02 §3, §4, §7, §8`

**Goal.** Everyone signs in from one page and lands in the right place.

**Scope.** `/auth/login` (three methods, no role toggle, no "keep me signed in"); forgot and reset password (`/auth/forgot-password`, `/auth/update-password`); landing rules from `resolveLanding`; deep links through a `next` parameter; sign-out; "You're not part of any workspace"; Supabase session settings (30-day inactivity).

**Rules.**
- SG-01 `next` must be a relative path on our origin; anything else is ignored.
- SG-02 Wrong email or password shows one message, whether or not the email exists.
- SG-03 Access is checked against current memberships on every request (SI-BR-10).

**States.** PG-02 §8: wrong credentials, too many attempts, expired link, unconfirmed email, Google failure.

**Acceptance.** PG-02 SI-AC-01 to SI-AC-04 and SI-AC-10, plus:
- U08-AC-01 `next=https://example.com` after sign-in lands on the normal landing page.

**Tests.** End-to-end: password sign-in; sign-in link from `generateLink`; reset password; deep link returns after sign-in; open-redirect attempt; removed member gets the 404 on the next request; rate-limit message after repeated failures; axe; 360 px.

**Analytics.** `signed_in` (method).

**Prompts.** a) sign-in and reset · b) landing, deep links, sign-out, no-workspace page. U08b switches `lib/auth/post-auth.ts` to `resolveLanding` (U06b), calls `set_last_workspace`, and shows the `no-access` notice ("You don't have access to that page") with an info tone.

*As built (U08b, `docs/specs/U08b-landing-sign-out.md`): the landing lives in `modules/identity` (`resolvePostAuthPath`, `loadLanding`, `setLastWorkspace` in `server.ts`); `lib/auth/post-auth.ts` is gone (lib can't import modules). Pulled forward from U09 and U14 (founder, 2026-12-05): guarded placeholders at `/w/[handle]/(studio)/dashboard` (`requireMember`) and `/w/[handle]/portal` (`requireClient`), the `/w/[handle]` role redirect, and `/dashboard` as a redirect to the landing. The workspace pages call `set_last_workspace`. `/no-workspace` (SI-BR-11) is shown when the profile remembers a last workspace but no membership is left. Q-05 closed by ADR-0009: portal on paths, host-only sessions, custom domains later.*

---

### U09 — App shell, navigation and first-run dashboard
`Phase 2 · Week 1 · M · Depends on: U08 · Sources: §4.4, §4.5, PG-02 §6, final design (prototype: sidebar, top bar, account menu)`

**Goal.** The frame every studio page lives in, and a useful first screen for a new workspace.

**Scope.**
- `app/w/[handle]/(studio)/layout.tsx`: `requireMember` and `set_last_workspace` (moved from the U08b placeholder page); the U08b placeholder `app/w/[handle]/(studio)/dashboard/` becomes the real dashboard (`/dashboard` already redirects to the landing); sidebar per §4.4 built from **one navigation config** where each item declares its required roles and feature key; top bar with breadcrumbs; account menu with the workspace switcher (lists every membership; client memberships marked; switching sets the last workspace); mobile navigation in a sheet.
- One 404 page for unknown handles, workspaces you're not in and hidden records. Route error boundary with request ID.
- Dashboard first-run: greeting and a **setup checklist** built from a registry. Each later unit registers its own item (business details and payment details in U12, first client in U13, first service in U21, first quotation in U23, invite your team in U11). An item is done when its data exists; nothing is stored as "checked".

**Rules.**
- SH-01 Navigation items appear only when role and plan allow them; the server still checks on every request.
- SH-02 Members land on the dashboard until U18 adds My work, then on My work (PG-02 §4).

**Acceptance.**
- U09-AC-01 An Owner, an Admin and a Member each see the sidebar the matrix in §3.5 allows.
- U09-AC-02 A user in two workspaces switches between them from the account menu; the choice is remembered.
- U09-AC-03 `/w/someone-elses-handle/dashboard` shows the same 404 as a nonexistent handle.
- U09-AC-04 A new workspace sees the checklist; registered items link only to pages that exist.

**Tests.** End-to-end: U09-AC-01–04; mobile navigation at 360 px; axe on the dashboard.

**Prompts.** a) layout, navigation config, switcher, 404 and error pages · b) first-run dashboard and checklist registry. `app/w/[handle]/page.tsx` (role redirect) exists from U08b.

*As built (U09a, `docs/specs/U09a-app-shell.md`): the navigation config is `NAV_ITEMS` in `modules/identity/domain/navigation.ts` (`visibleNavigation`, `navItemForPath`). It lists every §4.4 item with its roles, feature key and building unit; an item stays hidden (`available: false`) until its unit ships the page and flips it (founder, 2026-12-06), so today every role sees Dashboard only. Dashboard includes Members until U18 (SH-02). The feature check is "allow" until U10 passes entitlements to `visibleNavigation`. The shell (sidebar, top bar, account menu, mobile sheet) lives in `modules/identity/components/`; the studio layout loads it once per request (`_shell/load-shell.ts`), sets the last workspace there, and every page still calls `requireMember` (layouts don't re-render on navigation). Switching is the `switchWorkspaceAction` server action → `switchWorkspace` use case (`workspace_switched`). One 404 at `app/not-found.tsx`; a 404 found after streaming starts keeps status 200 and the page's title (Next streaming). The studio error page shows the server error's digest, else the page load's request ID.*

*As built (U09b, `docs/specs/U09b-dashboard-checklist.md`): the registry is `SETUP_ITEMS` in `modules/identity/domain/setup-checklist.ts`, Owner and Admin only, Invite your team on Business only. Like the sidebar, every item is listed with its unit and stays hidden until that unit flips `available` and adds its done check to `SETUP_CHECKS` (`modules/identity/application/load-setup-checklist.ts`), so today a new workspace sees the greeting ("Good morning, Asha", Asia/Kolkata until U12) and the first-run empty state; the checklist card ("Finish setting up", N of M done) first appears in U12.*

---

### U10 — Plans and limits (entitlements)
`Phase 2 · Week 1 · M · Depends on: U06 · Sources: pricing-and-entitlements.md §3–§7 (draft; values per A-10)`

**Goal.** Every plan limit and feature gate is answered by one function, so prices and plans can change without code changes.

**Data.** `features`, `plans`, `plan_versions`, `plan_features`, `subscriptions`, `addons`, `entitlement_overrides` as in the pricing document §7.1. Seed the four draft plans, every feature key in §4 of that document, and the reserved keys (§2.19 item 4) switched off. Custom fields enabled on the top plan only.

**Rules.** Pricing document PR-BR-01 to PR-BR-06, plus:
- EN-01 A new workspace gets a 14-day trial of Solo (Freelancer) or Studio (Business), created by a trigger on workspace insert.
- EN-02 When a trial ends without a paid subscription, a daily job moves the workspace to Free and notifies the Owner. Data over Free's limits becomes read-only (pricing §6.3).
- EN-03 Usage is counted, not stored: seats (staff memberships plus pending member invites), active clients (defined in U13 and extended by later units), storage bytes, custom field count.
- EN-04 Beta workspaces get plans through a script, `pnpm admin:set-plan <handle> <plan>`, which asks for confirmation against staging or production.

**Also in this unit.** `private.entitlement(workspace_id, key)` and `private.usage(workspace_id, key)` in SQL; `entitlements.can()`, `remaining()` and `assertWithinLimit()` in TypeScript (returns `LIMIT_REACHED`); `LimitBanner`, `UpgradePrompt`, `ReadOnlyBanner`; Settings › Plan (current plan, trial days left, usage meters; "Upgrade" says "Contact us during beta" until U46).

**Acceptance.**
- U10-AC-01 Changing a plan's feature value in the database changes behaviour with no code change.
- U10-AC-02 An override with an expiry applies until it expires.
- U10-AC-03 A trial ending moves the workspace to Free and the Owner is told.
- U10-AC-04 No TypeScript file mentions a plan name (lint or grep check in CI).

**Tests.** Database (the rule lives once, in SQL): effective entitlement = plan + add-ons + overrides. Database: function results per plan; trial trigger; policies (Owner reads, Admin reads, others none). Integration: lapse job. End-to-end: plan page shows usage.

**Analytics.** `trial_started`, `trial_ended` (moved_to).

**Prompts.** a) tables, seed, functions, lapse job · b) TypeScript API, banners, plan page, admin script.

*As built (U10a, `docs/specs/U10a-entitlements-data.md`): Free is kept (PR-Q-2, founder 2026-12-08); prices and limits are seed data. The catalogue lives in schema `private` (fourth recorded exception to the tenant column, founder 2026-12-08). The rule is `private.effective_entitlements`: an add-on adds to a finite limit, an unexpired override replaces what it sets. The app reads `workspace_entitlements(ws)` (staff; no plan name or price) and `workspace_plan(ws)` (Owner, Admin). New workspaces trial the plan with `trial_for_kind` = their kind; `lapse_expired_trials` moves them to the `is_fallback` plan. `set_workspace_plan` and `set_plan_feature` are secret-key only, for the admin script and tests. `accept_invitation` refuses a member invite with `53400` when seats are full. `private.usage` counts seats; active clients, storage and custom fields return 0 until U13, U34 and U42 replace it. The lapse job is `lib/jobs/lapse-trials.ts` (02:00 IST), email `trial-ended`.*

*As built (U10b, `docs/specs/U10b-entitlements-api-plan-page.md`): `modules/entitlements` reads the list from `workspace_entitlements` once per request; `can`, `remaining`, `fitsWithinLimit` and `usageLevel` are pure functions over it, and `assertWithinLimit` returns `LIMIT_REACHED` (`limitReachedFromDb` maps the database's `53400` to the same). `FEATURE_KEYS` is a typed list checked against the catalogue by a database test. The sidebar hides items whose feature is off and shows Owners and Admins a plan card. Settings › Plan is at `/settings/plan` (founder, 2026-12-12); U12 adds it to the Settings navigation. `pnpm admin:set-plan` confirms unless `FLOWDESK_ENV=dev`. The plan-name check (U10-AC-04) is `scripts/check-plan-names.ts`, run by `pnpm lint`; a reviewed exception ends its line with `plan-name-ok`.*

---

### U11 — Team and member invites
`Phase 2 · Week 1 · M · Depends on: U09, U10 · Sources: PG-02 §2, §5.1, §5.3, §5.4, §6, §13`

**Goal.** A Business workspace can bring in its team with the right access.

**Scope.** Settings › Team: members (name, email, job title, access, joined), pending invites (resend, cancel, copy link), Invite member sheet (name, work email, job title, access). Change access, remove member, transfer ownership. `/invite/[token]` for member invites with every state in PG-02 §5.3. Invite email. Registers the "Invite your team" checklist item (Business only).

**Rules.** SI-BR-01 to SI-BR-08, SI-D-05, plus:
- TM-01 Only the Owner can grant or remove Admin access. Admins can invite, remove and edit Members only.
- TM-02 The Owner can't be removed. Ownership transfers only to an existing Admin, with type-to-confirm; the old Owner becomes Admin.
- TM-03 Pending member invites count against seats. When no seat is left, Invite is replaced by the plan's next step (pricing §3).
- TM-04 Freelancer workspaces show "Switch to Business to add your team" with a link to the conversion setting (U12).

**Acceptance.** PG-02 SI-AC-05 to SI-AC-08 and SI-AC-10 to SI-AC-12, plus:
- U11-AC-01 An Admin can't invite an Admin or change an Admin's access, by UI or by direct request.
- U11-AC-02 With all seats used, a new invite returns `LIMIT_REACHED`.
- U11-AC-03 After ownership transfer, the new Owner can delete the workspace and the old one can't.

**Tests.** Database: Members can't read or create invites; Admin-invite refused for Admin. End-to-end: invite → new account accepts → lands per role; wrong account refused; expired; resend invalidates the old link; seat limit; remove member then their next request is a 404; axe.

**Analytics.** `invite_sent` (kind, role, channel), `invite_accepted` (kind, role, days since sent), `member_removed`.

**Prompts.** a) use cases, policies, email, tests · b) Team settings · c) invite page and sign-in with the invited email locked (split from b, 2026-12-20: about 35 files together).

*As built (U11a, `docs/specs/U11a-team-invites-data.md`): every team write is a trusted database function (`invite_member`, `resend_invitation`, `cancel_invitation`, `update_member`, `remove_member`, `transfer_ownership`), each deciding TM-01/TM-02/SI-D-05 itself and writing its audit row in the same transaction; `invitations` still has no write grants. `invite_member` resends a pending invite for the same email (SI-BR-04) and takes the seat lock shared with `accept_invitation`. Tokens are made in the database and returned once; only the hash is stored, so "Copy link" makes a new link like resend, without email (founder, 2026-12-20). `team_members` gives staff the list with emails; `peek_invitation` (also `anon`) is the invite page's lookup. Transfer refuses an Admin who owns another workspace (SU-BR-08). U11-AC-03's delete half waits for U12.*

*As built (U11b, `docs/specs/U11b-team-settings.md`): Settings › Team at `/w/<handle>/settings/team`, before the Settings navigation (U12), reached from the account menu's "Invite members" (`?invite=1` opens the sheet) and the "Invite your team" checklist item (done when anyone besides the Owner is on the team or invited). Members see the list read-only; Freelancers see "Switch to Business to add your team" with no link until U12. At the seat cap the Owner sees "Contact us during beta to add a seat." with the Plan link, until U46. An invite saved without its email (EXTERNAL) closes the sheet and points to Resend or Copy new link. `ConfirmDialog` gained a controlled mode for menu items. End-to-end runs start the Inngest dev server next to the test build (`INNGEST_DEV=1`, `EMAIL_TRANSPORT=capture`), so app email lands in `tests/.outbox/` (founder, 2026-12-20).*

*As built (U11c, `docs/specs/U11c-invite-page.md`): `/invite/[token]` is public in Proxy, and `loadInvitePage` picks its screen with `inviteScreen`. The screens: unusable (one for unknown, cancelled and expired, not naming the workspace), on to the landing page (used or already a member), signed out (locked email, email link, Google, password sign-in or sign-up, with no "account exists?" check), Accept (name asked only when the profile has none, empty field: founder, 2026-12-20), and wrong account (masked email, Google wording after `?via=google`, "Sign out and continue"). Login and sign-up lock the invited email when `next` is a live invite, reading it from the database. `acceptInvite` saves a missing name first. No migration.*

---

### U12 — Settings
`Phase 2 · Week 1 · L · Depends on: U09 · Sources: PG-01 §5 step 3 deferred fields, §2.15, final design (prototype: Settings)`

**Goal.** Everything a studio configures once, in one place, asked for only when needed.

**Data.** `workspace_settings` (one row per workspace, created with it) and `india_states` (GST state codes and names, seeded).

**Scope.**
- **Workspace:** name; handle change (old handle redirects); logo (stored under `{workspace_id}/branding/`, used on documents and the portal); brand colour (gated `branding.portal`); time zone; **working hours** (default Mon–Sat 10:00–19:00, used by A-04); convert Freelancer → Business (one way, with confirmation).
- **Business and tax:** legal name, display name, address, state, PIN, GST registered (yes/no), GSTIN (validated, its state code must match the state), PAN, default SAC code, default GST rate (18%).
- **Payments:** UPI ID and payee name; bank account holder, account number (shown masked), IFSC, bank and branch; what appears on invoices.
- **Documents:** series prefixes with a live preview of the next number (§3.7), payment terms (default 15 days), default payment schedule (50% on signing / 50% before final files), default terms and conditions (rich text), invoice footer, payment reminders on/off (used in U33).
- **Client portal defaults:** show invoices, show progress, allow messages.
- **Account:** name and avatar; change email; sign-in methods (link Google, set or change password); sign out other devices; delete account (blocked while you own a workspace with other members).
- **Danger zone:** delete workspace (Owner; type-to-confirm; 30-day soft delete during which nobody, including clients, can open it; then a purge job). Warn that GST records must be kept for years, and offer export (U44) once it exists.
- Checklist items: "Add business details", "Add payment details".

**Rules.**
- ST-01 Workspace settings are Owner and Admin only. Account settings are the user's own.
- ST-02 A GSTIN's first two digits must equal the selected state's GST code.
- ST-03 Changing prefixes or payment terms affects documents issued afterwards only.
- ST-04 A handle change keeps the old handle as a redirect; old handles can't be taken by another workspace.
- ST-05 Converting to Business is irreversible and turns on review-required for project tasks by default.

**States.** Unsaved-changes guard on every section; validation errors inline; logo upload progress and failure.

**Acceptance.**
- U12-AC-01 A GSTIN that fails the check character or doesn't match the state is refused with a clear message.
- U12-AC-02 After a handle change, old links redirect to the new handle.
- U12-AC-03 A Member opening any workspace settings URL gets the 404.
- U12-AC-04 The next-number preview matches what U22 will issue.
- U12-AC-05 Deleting a workspace makes it unreachable for all its members and clients immediately; it is purged after 30 days.

**Tests.** Unit: settings schemas and validators. Database: policies on `workspace_settings`. End-to-end: each section saves and reloads; U12-AC-01–05; axe; 360 px.

**Analytics.** `settings_updated` (section), `workspace_converted`, `workspace_deleted`.

**Prompts.** a) workspace, business and tax: data, rules, use cases · b) their screens (Settings layout, Workspace and Business pages) · c) payments, documents, portal defaults · d) delete a workspace (the danger zone) · e) account: profile and sign-in · f) delete an account. (Six, not three: the first came to about 30 files, founder 2026-12-20; the danger zone comes before Account because deleting an account deletes a workspace you own alone, founder 2026-12-27; Account splits in two, as deleting an account needs its own migration (`workspaces.created_by` is `on delete restrict`), founder 2026-12-27.)

*As built (U12a, `docs/specs/U12a-workspace-business-data.md`): migration `u12_workspace_settings`. `india_states` is global seed data in `public` (read-only for signed-in users; fifth recorded exception to the tenant column), kept equal to `modules/settings/domain/states.ts` by a database test. `workspace_settings` is keyed by `workspace_id`, made by a trigger on `workspaces`; staff read it (working hours feed task time), Owner and Admin update it through column grants and RLS; checks repeat ST-02 (GSTIN valid, its state code the chosen state, registered ⇔ GSTIN, PAN matches GSTIN). The display name is `workspaces.name`; documents print `legal_name`. Workspace rows change only through `update_workspace`, `change_workspace_handle` (old handle to history, audited, 5 changes a day) and `convert_to_business` (Owner only, audited; a Freelancer trial moves to the Business trial plan with the same end date, Free stays Free, found by `trial_for_kind`; founder 2026-12-20). Brand colour is a preset key (gated by `branding.portal` in the use case and a trigger); logos live in the public `branding` bucket (PNG, JPEG, WebP, 2 MB) under `<workspace_id>/branding/`, written with a signed upload URL. Default GST rates offered: 0, 5, 18, 40% (CA to confirm, A-13). Old handle links keep their path: `proxy.ts` forwards the path and `requireAccess` swaps the handle (`lib/auth/handle-path.ts`). ST-05's review default is set from `workspaces.kind` by U17, not stored here.*

*As built (U12b, `docs/specs/U12b-workspace-business-screens.md`): Settings has one page per section (`/settings/workspace`, `/settings/business`, then Team and Plan) with a section nav (`modules/settings/domain/sections.ts`); `/settings` sends the Owner and Admins to Workspace and gives anyone else the 404. Members keep the read-only Team list (U11b), so U12-AC-03 covers every Settings page but Team. Logo and brand colour save on their own; the text sections use Save. The unsaved-changes guard (`components/flowdesk/navigation-guard.tsx`) catches every same-site link with a capture listener on the document, plus reload and close; the browser's back button isn't caught. `FormField` moved to `components/flowdesk/`. "Add business details" is on the checklist, checked through `businessDetailsDone` in `modules/settings/server.ts`.*

*As built (U12c, `docs/specs/U12c-payments-documents-portal.md`): migration `u12_payments_documents`. UPI and bank details live in `workspace_payment_details` (one row per workspace, made by a trigger), which only the Owner and Admins can read or change (Q-10: all staff share `authenticated`, so column grants can't hide them from Members); every change is audited by field name, never value (`payment_details_updated`); the browser only ever gets the account number masked (`•••• 6789`). Clients will see the details on invoices through U28's trusted read. `workspace_settings` gained the seven prefixes (1-5 capitals or digits, all different, so no two series print the same number), `payment_terms_days` (0-180), `default_payment_schedule` (1-6 items of label, `percent_bp`, trigger `on_signing` or `manual`, adding up to 100%; milestone and date triggers are set on the scope in U26), `default_terms` and `invoice_footer` as plain text (rich text when U16 brings the editor), `payment_reminders_enabled` (turning it on needs `invoices.reminders`, checked by the use case and a trigger; U33 checks again when it sends) and the three portal defaults (never gated, copied to each client in U13). Number format `PREFIX/YY-YY/0001` is `formatDocumentNumber` in `modules/settings/domain/documents.ts`; the preview shows number 1 of today's financial year in the workspace's time zone, and U22's `next_document_number` must give the same string (the rest of U12-AC-04). Pages `/settings/payments`, `/settings/documents`, `/settings/portal`; "Add payment details" on the checklist through `paymentDetailsDone`.*

*As built (U12d, `docs/specs/U12d-delete-workspace.md`): migration `u12_delete_workspace`. `delete_workspace` (Owner only, the name typed and compared trimmed) ends every membership and pending invite at once, clears `last_workspace_id` pointers, writes `workspace_deleted` to the audit log with the counts, and sets `deleted_at`, `deleted_by` and `purge_after` (30 days); every policy goes through membership, so nobody can open the workspace from then on, and its Owner can start a new one or delete their account at once. No self-serve restore (founder, 2026-12-27). Triggers refuse a new membership or invitation on a deleted workspace, whoever writes it. `purge_deleted_workspaces` (secret key; daily job `workspaces-purge` at 03:30 IST in `modules/settings/jobs/`, registered in `app/api/inngest/route.ts` since `lib/` never imports modules) deletes due workspaces, which cascades every row and the audit log, after reserving their current and past handles in `private.reserved_handles` (ST-04); the job then removes their `branding` files. Units that add a bucket add it to the job's `WORKSPACE_FOLDERS`. `lapse_expired_trials` skips deleted workspaces. Page `/settings/data` "Data and privacy" (Owner only: export placeholder for U44, the delete card with the GST record-keeping warning).*

*As built (U12e, `docs/specs/U12e-account.md`): migration `u12_account`. `profiles.avatar_url` became `avatar_path` (never written before), checked to sit in the person's own folder of the new public `avatars` bucket (PNG, JPEG, WebP, 1 MB; `<user_id>/<random>.<ext>`, written only by that person). `verify_my_password` checks the caller's current password in the database, 10 tries per 15 minutes; the change also passes `current_password` to Auth, which DEV requires. Auth stores a random password for accounts made with an email link, so nobody can be told apart as "without a password": the Password card always asks for the current one and offers "Email me a link to set one" (the reset flow). Page `/settings/account` for every staff role, first in the section nav under its own Account group; Members land there from `/settings` and reach it from the account menu (the sidebar's Settings item stays Owner and Admin). Cards: Profile (photo and name; the photo shows in the account menu), Email (double-confirmed change; the first link says to open the other), Password, Sign-in methods (Link Google through `/auth/callback?link=google`; a Google account with another email is unlinked at once, PG-01 §3), Devices (sign out of other devices). Account use cases live in `modules/identity`; `SectionCard` and `applyServerErrors` moved to `components/flowdesk/`, and the signed-URL upload to `lib/signed-upload.ts`. "Allow manual linking" is on in `supabase/config.toml`; hosted projects switch it on in the dashboard (DEV: founder; staging and production at the beta gate).*

---

### U13 — Clients and contacts
`Phase 3 · Week 2 · M · Depends on: U12 · Sources: §3.5, A-01, A-15, final design (prototype: Clients)`

**Goal.** One record per client with its people, which every document, project and invoice hangs off.

**Data.**
- `clients` — `name`, `type` (`company`/`individual`), billing address with `state_code` (references `india_states`) and PIN, `gstin` (optional), `pan` (optional), `email`, `phone`, `website`, portal settings `portal_show_invoices`, `portal_show_progress`, `portal_allow_messages` (defaults from settings), `archived_at`.
- `contacts` — `client_id` (nullable: a contact can exist without a client, §2.19 item 3), `full_name`, `email citext`, `phone`, `job_title`, `is_primary`, `is_billing`, `archived_at`.
- Adds the foreign key from `workspace_members.client_id` to `clients`.
- `private.usage(ws, 'clients.active_limit')`: in this unit, non-archived clients. U17, U26 and U27 narrow it to the pricing definition (open project, unsigned scope or unpaid invoice).

**Rules.**
- CL-01 Billing state is required (it decides GST place of supply). GSTIN is optional; when given it is validated and its state code must match.
- CL-02 At most one primary contact per client; the billing contact (default: primary) receives invoices and reminders.
- CL-03 Contact email is unique within a workspace.
- CL-04 Clients are archived, not deleted. Archived clients are hidden by default and can't get new projects or documents. Restore brings them back.
- CL-05 Creating a client is limited by `clients.active_limit`.
- CL-06 Members see no clients in this unit; U17 lets them read the clients of their projects (A-15).

**Screens and components.**

| Route | Contents |
|---|---|
| `/clients` | `DataTable`: name, primary contact, state, status (later units add active projects and outstanding amount). Filters: active / archived, search |
| New client sheet | Name, type, state, GSTIN, primary contact (name, email, phone) |
| `/clients/[id]` | Header with name, pills and actions (Edit, Archive, Give portal access from U14). Tabs from a **detail-tab registry** that later units add to: Overview (details, contacts) now; Activity (U16), Projects (U17), Documents (U23+), Invoices (U27), Files (U34) |

Builds `DataTable`, `FilterBar`, `RecordLink`, `ClientPicker`, `ContactPicker`. Registers the "Add your first client" checklist item.

**States.** Duplicate contact email (shows the existing contact); client limit reached; archived client read-only banner.

**Acceptance.**
- U13-AC-01 A client can't be saved with a GSTIN whose state code differs from its billing state.
- U13-AC-02 Making a second contact primary unmarks the first.
- U13-AC-03 An archived client doesn't appear in pickers.
- U13-AC-04 On Free, creating a client past the limit returns `LIMIT_REACHED` and shows the banner.
- U13-AC-05 Signed in to another workspace, the client's URL is a 404.

**Tests.** Unit: client schema rules. Database: §5.3 matrix on both tables; one-primary constraint; unique email. End-to-end: create, edit, add contacts, archive and restore; U13-AC-01–05; `DataTable` sort, filter and pagination in the URL; axe; 360 px.

**Analytics.** `client_created`, `contact_created`, `client_archived`.

**Prompts.** a) tables, policies, use cases · b) list, detail page, tab registry, `DataTable`.

---

### U14 — Client portal foundation and access
`Phase 3 · Week 2 · M · Depends on: U11, U13 · Sources: PG-02 §5.2–§5.4, SI-D-02, SI-D-05`

**Goal.** A studio can let a client's contact into a branded portal that shows only that client's things.

**Scope.**
- Give portal access to a contact (Owner/Admin): send an invite email or copy the link (the same invite, same rules).
- Client invite acceptance on `/invite/[token]`: no workspace setup; email sign-in link by default; Google only if its email matches.
- Client membership (`role = client`, `client_id`). Revoke access (removes the membership; the next request is a 404).
- Per-client portal settings (show invoices, show progress, allow messages) on the client page.
- Portal layout `/w/[handle]/portal`: `requireClient`; studio name, logo and brand colour (if entitled); phone-first navigation that shows only what the settings allow; a **portal page registry** later units add to.
- Portal links in pages and emails come from one helper (`portalUrl(workspace, path)`), and portal pages never link to `/auth/*` or studio routes directly, so custom domains stay a later Proxy change (ADR-0009). Replaces the U08b portal placeholder and moves its `set_last_workspace` call into the layout.
- Portal home: "Nothing needs you right now", the studio's contact details. Later units add "needs your attention" items.
- Client policies on `clients` (own row) and `contacts` (own row).

**Rules.**
- PT-01 Several contacts of one client may have portal access (replaces PG-02 SI-AS-03).
- PT-02 Portal pages read only through the `portal` module's read models, never through studio queries.
- PT-03 A client never sees drafts, internal records or another client's records.
- PT-04 Portal access is never blocked by the studio's plan or lapse (EN, pricing principle 2).

**Acceptance.** PG-02 SI-AC-09, plus:
- U14-AC-01 Client A of a workspace can't read client B's row or contacts, by UI or direct query.
- U14-AC-02 After revoking, the contact's next portal request is a 404 without signing out.
- U14-AC-03 A copied portal link opened by someone signed in with another email can't be accepted.
- U14-AC-04 The portal shows the studio's logo and works at 360 px.

**Tests.** Database: client policies with two clients in one workspace. End-to-end: give access → invite email from the capture outbox → portal home; copied-link path; Google with a different email refused; revoke; studio on a lapsed plan still lets the client in; axe.

**Analytics.** `portal_access_granted` (channel), `portal_access_revoked`, `portal_viewed` (client page views, IDs only).

**Prompts.** a) invites, membership, policies, revoke · b) portal layout, home, settings, branding.

---

### U15 — Leads
`Phase 3 · Week 2 · M · Depends on: U13 · Sources: §3.6 (Lead), A-05, final design (prototype: Leads)`

**Goal.** Track prospects until they become clients.

**Data.** `leads` — `full_name`, `company`, `email`, `phone`, `source` (`referral`, `website`, `instagram`, `linkedin`, `price_card`, `other`), `stage`, `estimated_value_paise`, `owner_user_id`, `next_follow_up_on`, `lost_reason`, `converted_client_id`, `converted_at`, `archived_at`.

**Rules.**
- LD-01 Stages follow §3.6. `won` is reached only by Convert; `lost` needs a reason.
- LD-02 Convert creates a client and its primary contact from the lead, or links an existing client (suggested by matching email or GSTIN). The lead becomes read-only with a link to the client.
- LD-03 A follow-up is due on `next_follow_up_on` and overdue from the next day (LB-02).
- LD-04 Leads need the `leads` feature (not on Free in the draft pricing). Managers only (A-05).

**Screens.** `/leads` as a table or a board by stage (drag between open stages; Convert and Lost through dialogs); New lead sheet; `/leads/[id]` with details, follow-up date, Activity (U16) and, later, Quotations (U23) and package requests (U25).

**States.** Feature not on plan (upgrade prompt); converted lead read-only; duplicate email suggests the existing lead or contact.

**Acceptance.**
- U15-AC-01 Dragging a lead to Won opens Convert instead of changing the stage.
- U15-AC-02 Converting creates exactly one client and contact; converting again is refused.
- U15-AC-03 A Member can't read leads.

**Tests.** Unit: stage transitions. Database: manager-only matrix. End-to-end: create → move stages → convert → client exists; lost needs a reason; follow-up overdue display at the day boundary; plan gate; axe.

**Analytics.** `lead_created` (source), `lead_stage_changed` (from, to), `lead_converted`, `lead_lost`.

**Prompts.** a) data, rules, convert use case · b) list, board, detail.

---

### U16 — Notes, meetings, calls and timeline
`Phase 3 · Week 2 · M · Depends on: U13 · Sources: §2.19 item 7, module outline "Support modules"`

**Goal.** Everything said and agreed with a client or lead is recorded against that record.

**Data.**
- `notes` — linked entity, `body_json`, `body_text`, `pinned`, `author_user_id`.
- `meetings` — linked entity, `title`, `starts_at`, `duration_minutes`, `location_or_link` (text; no calendar sync in the MVP), attendees (contacts and members through `meeting_attendees`), `notes_json`.
- `calls` — linked entity, `contact_id`, `direction` (`incoming`/`outgoing`), `occurred_at`, `duration_minutes`, `outcome`, `notes_json`.
- `record_events` — linked entity, `type`, `summary`, `actor_user_id`. Written by use cases in other modules ("Invoice INV/26-27/0003 issued").
- Linkable entities now: client, contact, lead. U17 adds project.
- `private.assert_entity(entity_type, entity_id, workspace_id)` and the trigger that calls it (§3.1 Polymorphic links), deferred from U04.

**Rules.**
- AV-01 Notes, meetings and calls are internal. Clients never see them.
- AV-02 Authors edit and delete their own; managers can edit and delete any.
- AV-03 Members can add and read activity only on records they can see.
- AV-04 The timeline merges notes, meetings, calls, tasks (U18) and record events, newest first, with type filters and keyset pagination. Pinned notes sit on top.

**Screens and components.** `RichTextEditor` and `RichTextView` (paragraphs, two heading levels, bold, italic, lists, checklists, links); `ActivityTimeline` with a composer (Note · Meeting · Call); added as the Activity tab on clients, contacts and leads.

**Acceptance.**
- U16-AC-01 A client can't read any note, meeting or call, even by direct query.
- U16-AC-02 Pasted HTML with a script renders as inert text.
- U16-AC-03 The timeline shows events from other modules once they write them.

**Tests.** Unit: timeline merge and ordering. Component: editor allow-list. Database: matrix including client and member cases. End-to-end: add, pin, edit, delete a note; log a meeting with attendees and a call; filter the timeline; axe.

**Analytics.** `note_created`, `meeting_logged`, `call_logged`.

**Prompts.** a) tables, policies, record events API · b) editor, timeline, composer, tabs.

---

### U17 — Projects and milestones
`Phase 4 · Week 2 · M · Depends on: U13, U14 · Sources: §3.6 (Project, Milestone), project-doc "How it works", final design (prototype: Projects)`

**Goal.** Every piece of client work is a project with milestones the studio and the client can follow.

**Data.**
- `projects` — `client_id`, `name`, `code` (short, unique per workspace, e.g. `MER-01`), `description_json`, `status`, `start_date`, `due_date`, `lead_user_id`, `scope_id` (set by U26), `review_required_default` (Business: on), `billable_default`.
- `project_members` — project, user. The lead is always a member.
- `milestones` — `project_id`, `client_id` (copied), `name`, `description`, `due_date`, `position`, `completed_at`, `client_visible` (default true).
- View `project_progress` (security invoker): milestone and task counts and percentages.
- Extends: member read access to the clients and contacts of their projects (A-15); `private.on_project`; active-client usage counts open projects; project as a linkable entity for activity.

**Rules.**
- PJ-01 A project belongs to one non-archived client.
- PJ-02 Status transitions follow §3.6. Completing a project with open tasks is refused; the dialog offers "Cancel remaining tasks".
- PJ-03 A milestone completes automatically when all its tasks are done or cancelled; a milestone with no tasks can be completed by hand; it reopens if one of its tasks reopens.
- PJ-04 Progress = done tasks ÷ non-cancelled tasks per milestone; project progress = completed milestones ÷ milestones (tasks if there are no milestones). Computed in one place (`project_progress`).
- PJ-05 Members see only projects they belong to. Freelancer workspaces have no project members.

**Screens.**
- `/projects`: cards or table (name, client, progress, due date, status, lead); filters.
- New project sheet: client, name, dates, lead, members, review required (Business only).
- `/projects/[id]`: header, `ProgressMeter`, milestones (add, reorder, edit, complete), tabs from a registry: Overview now; Tasks (U18), Time (U19), Files (U34), Messages (U36), Money (U29/U32, managers only), Activity (U16).
- **Portal (if "progress" is on):** project list and a read-only milestone timeline with due dates and status.

**Acceptance.**
- U17-AC-01 A Member added to project A sees it and its client; they don't see project B.
- U17-AC-02 Completing the last open task of a milestone completes the milestone; reopening the task reopens it.
- U17-AC-03 The client sees milestones of their own projects only, and none when "progress" is off.

**Tests.** Unit: progress and milestone completion rules. Database: matrix including member-on and member-off project and two clients. End-to-end: create a project with milestones; reorder; complete; portal timeline; axe; 360 px.

**Analytics.** `project_created`, `project_status_changed`, `milestone_completed`.

**Prompts.** a) tables, policies, progress view · b) list, project page, portal timeline.

---

### U18 — Tasks, to-dos and My work
`Phase 4 · Week 2 · L · Depends on: U16, U17 · Sources: §3.6 (Task), confirmed task decisions (§1.7)`

**Goal.** One task model for project work, follow-ups on any record and personal to-dos, with a clear view of each person's work.

**Data.**
- `tasks` — `title`, `description_json`, `status`, `priority` (`low`/`normal`/`high`/`urgent`), `assignee_user_id`, `due_date`, `planned_start_at`, `planned_end_at`, `project_id`, `milestone_id`, linked entity (client, contact, lead, project), `client_visible`, `requires_review`, `requires_client_approval`, `position`, `started_at`, `completed_at`, `created_by`.
- `task_comments` — task, author, body (internal only).

**Rules.**
- TK-01 Three kinds by links: **project task** (`project_id`), **follow-up** (linked entity, no project), **personal to-do** (neither; visible only to its creator).
- TK-02 A project task's assignee must be on the project (or be a manager).
- TK-03 Planned end can't be before planned start. A due date before the planned start shows a warning, not an error.
- TK-04 Status changes go only through the transition table in `domain/task-status.ts` (§3.6). Start sets `started_at`; Complete sets `completed_at`. U19 adds time records to these same use cases.
- TK-05 `requires_review` defaults from the project (on in Business, off in Freelancer). `requires_client_approval` implies `client_visible`, and both apply to project tasks only.
- TK-06 Overdue = not done or cancelled, and today (workspace TZ) is after the due date.
- TK-07 On the board, reordering in a column saves position; moving to another column is a status change and is refused when the transition isn't allowed.

**Screens and components.**
- `/tasks`: list and board; filters (assignee, project, status, due: overdue / today / this week / no date) in the URL. Managers see all; members see their projects' tasks and their own.
- Project Tasks tab: board by status, or list grouped by milestone.
- `TaskDrawer`: every field above, comments, activity. Quick add.
- `/my-work`: my assigned tasks and my to-dos grouped Overdue · Today · This week · Later · No date. Members now land here (SH-02).
- "Add follow-up" on clients, contacts and leads; follow-ups appear in their timelines.

**Acceptance.**
- U18-AC-01 A personal to-do is invisible to everyone but its creator, managers included.
- U18-AC-02 Dragging a `todo` card to Done on a project board with review required is refused.
- U18-AC-03 A task due 12 Nov shows as due today on 12 Nov and overdue on 13 Nov (workspace TZ).
- U18-AC-04 A Member can't assign a task to someone outside the project.

**Tests.** Unit: every allowed and refused transition for each role and workspace type. Database: matrix including personal to-dos. Component: `TaskBoard` move rules. End-to-end: create, assign, move, comment; My work grouping; follow-up from a lead; axe; 360 px.

**Analytics.** `task_created` (kind), `task_status_changed` (from, to), `task_assigned`.

**Prompts.** a) data, state machine, policies · b) drawer, list and board · c) My work, follow-ups, comments.

---

### U19 — Task timer and time records
`Phase 4 · Week 2 · M · Depends on: U18 · Sources: confirmed timer decision (§1.7), A-04 (**blocking**)`

**Goal.** Start and Complete record when work happened, so the studio sees planned against actual and can bill hourly work.

**Data.** `time_entries` — `task_id`, `project_id`, `user_id`, `started_at`, `ended_at`, `elapsed_minutes`, `working_minutes` (stored when the entry stops, so later changes to working hours don't rewrite history), `billable` (from the project), `invoice_line_id`, `source` (`timer`; `manual`/`adjusted` reserved for U41), `note`.

**Rules.**
- TI-01 Start opens an entry. One running entry per task per person (partial unique index).
- TI-02 Complete closes the assignee's running entry on that task. There is no pause.
- TI-03 `working_minutes` = the overlap between the entry and the workspace's working hours, in its time zone (`domain/working-time.ts`). Holidays aren't modelled in the MVP.
- TI-04 Members can't edit time. Managers can correct an entry, with a required reason, and the change is audited.
- TI-05 An invoiced entry is locked.
- TI-06 Several of a person's tasks may run at once (A-04). The top bar shows "2 tasks running".
- TI-07 An entry running longer than 7 days is flagged on the dashboard (U39). Nothing stops automatically.

**Screens and components.** `TaskTimerButton` (Start / Complete, elapsed and working time); running-tasks indicator in the top bar and on My work; project Time tab (entries by person, working hours, billable, unbilled); manager correction dialog.

**Acceptance.**
- U19-AC-01 Started Monday 17:00 and completed Tuesday 11:00 with hours 10:00–19:00 gives 3 working hours (2 + 1) and 18 elapsed hours.
- U19-AC-02 A second Start on the same running task is refused.
- U19-AC-03 A manager's correction appears in the audit log with the reason.

**Tests.** Unit: working-time table (same day; across nights, Sundays and the 18:30 UTC boundary; start outside hours; zero length). Database: unique running entry; member can't update. End-to-end: Start → Complete records times; correction; axe.

**Analytics.** `task_started`, `task_completed` (working-minutes bucket).

**Prompts.** a) data, working-time domain, use cases · b) timer button, indicators, Time tab, correction.

---

### U20 — Reviews and approvals
`Phase 4 · Week 2 · M · Depends on: U18 · Sources: §3.6 (Task), PG-01 workspace-type descriptions, A-06`

**Goal.** In a Business workspace, managers approve work before clients see it as done, and clients approve the work they need to.

**Data.** `task_reviews` — `task_id`, `reviewer_user_id`, `reviewer_kind` (`staff`/`client`), `decision` (`approved`/`changes_requested`), `comment`. Revision count = number of `changes_requested` reviews (derived).

**Rules.**
- RV-01 Managers approve or request changes on `in_review` tasks. Requesting changes needs a comment.
- RV-02 Clients approve or request changes on their own `client_review` tasks through a trusted function. Requesting changes needs a comment.
- RV-03 Freelancer workspaces skip internal review (§3.6).
- RV-04 When a task reaches `client_review`, the client's portal contacts get an email "Work is ready for your approval" (direct email in this unit; U37 adds in-app notifications).
- RV-05 Review history shows on the task; clients see their own reviews only.
- RV-06 Change requests from clients are how revisions are handled in the MVP (A-06).

**Screens.** Review queue for managers (`/tasks` filtered to `in_review`); Approve / Request changes in `TaskDrawer`; portal: "Waiting for your approval" on portal home and on the project, with an approve / request-changes dialog.

**Acceptance.**
- U20-AC-01 Full path: member completes → manager requests changes → member starts and completes again → manager approves → client approves → done.
- U20-AC-02 A client can't review a task of another client or one that isn't in `client_review`.
- U20-AC-03 The task shows "Revision 2" after two change requests.

**Tests.** Database: the trusted function's allowed and refused cases. End-to-end: U20-AC-01 in both workspace types; client change request; axe on the portal dialog at 360 px.

**Analytics.** `review_submitted` (reviewer kind, decision).

**Prompts.** a) reviews data, trusted function, email · b) studio and portal screens.

---

### U21 — Service catalog and packages
`Phase 5 · Week 3 · S · Depends on: U12 · Sources: confirmed catalog decision (§1.7)`

**Goal.** Studios define their services and packages once and reuse them in every price card, quotation, scope and invoice.

**Data.**
- `services` — `name`, `description`, `unit` (`hour`/`day`/`item`/`month`/`fixed`), `rate_paise`, `sac_code`, `gst_rate_bp`, `category`, `active`, `archived_at`.
- `packages` — `name`, `description`, `inclusions` (list of short lines), `price_paise`, `delivery_days`, `revision_rounds`, `sac_code`, `gst_rate_bp`, `active`, `position`.
- `package_items` — optional breakdown: package, service, quantity.

**Rules.**
- CT-01 Documents copy catalog values when a line is added. Changing the catalog never changes a sent or issued document.
- CT-02 Allowed GST rates come from one constant list reviewed by the CA (A-13); default from settings.
- CT-03 Archive, don't delete. Managers only.

**Screens.** `/catalog` with Services and Packages tabs; create and edit sheets; drag to order packages. Registers "Add a service to your catalog".

**Acceptance.** U21-AC-01 Editing a service's rate leaves an existing draft line unchanged until the line is re-picked.

**Tests.** Database: manager-only matrix. End-to-end: create services and a package with inclusions; archive; axe.

**Analytics.** `service_created`, `package_created`.

**Prompts.** One.

---

### U22 — Document engine
`Phase 5 · Week 3 · L · Depends on: U21 · Sources: §2.14, §2.15, §3.7, A-13`

**Goal.** One shared engine for totals, GST, numbering, frozen snapshots, PDFs, share links and signatures, used by every document.

**Scope.**
- **Totals and GST** (`modules/documents/domain/`): line amounts, discounts, taxable value, CGST/SGST or IGST, totals, unregistered-studio case, place of supply, limits. `toDocumentView(snapshot)`: one view model for both the HTML preview and the PDF.
- `LineItemsEditor` and `TotalsPanel`: catalog picker (services and packages), free-text line, quantity, unit, rate, discount, SAC, GST rate, reorder, delete, live totals labelled intra-state or inter-state.
- `document_sequences` and `private.next_document_number(workspace_id, series, on_date)`: row lock, financial year from the date in the workspace's time zone, format from settings, 16-character check.
- `share_links` (token hash, document, expiry default 30 days, revoked, last viewed) and `private.resolve_share_link(token)` returning only that document's public view.
- `document_events` (sent, viewed, downloaded, reminded) and `signatures` (document, version hash, signer kind, signer user, typed name, consent text version, signed at, IP, user agent).
- PDF: base template (studio header with logo, addresses, GSTIN; title, number, dates; line table; tax breakdown; totals; terms; footer; page numbers), the `document/render-pdf` job, `pdf_status` handling, `DocumentPreview`.

**Rules.**
- DE-01 Quotations, scopes, invoices and credit notes all use the same totals function.
- DE-02 Numbers are assigned at issue or send, never at draft; no gaps; safe under concurrency.
- DE-03 Snapshots never change. PDFs render from snapshots only.
- DE-04 Share tokens are random, stored hashed, expire, can be revoked, and every view is logged.
- DE-05 The preview and the PDF use the same view model, so they can't disagree.

**Acceptance.**
- U22-AC-01 Totals match a table of worked examples, including intra- and inter-state, discounts, 0% lines, odd-paise splits and an unregistered studio. The CA's sample invoices are added to this table (A-13).
- U22-AC-02 Fifty concurrent number requests for one series return fifty unique, consecutive numbers.
- U22-AC-03 The PDF shows ₹ and Indian grouping correctly and breaks long line tables across pages with repeated headers.
- U22-AC-04 A revoked or expired share link shows "This link is no longer available."

**Tests.** Unit: totals and GST table; numbering format and financial-year boundary (31 Mar 23:59 vs 1 Apr 00:00 IST). Component: `LineItemsEditor`. Database: sequence concurrency; share link resolution; signature table policies. Integration: render job idempotency and failure marking. Manual: PDF look (§5.8).

**Prompts.** a) totals, GST, editor, totals panel · b) sequences, share links, events, signatures · c) PDF template, render job, preview.

---

### U23 — Quotations
`Phase 5 · Week 3 · M · Depends on: U15, U22 · Sources: §3.6 (Quotation), confirmed quotation decision (§1.7)`

**Goal.** Send a priced quotation to a lead or client by link and PDF, and know when it's accepted.

**Data.** `quotations` — `client_id` or `lead_id` (one required), `title`, `number`, `status`, `issue_date`, `valid_until` (default 15 days), `place_of_supply_state`, totals, `notes`, `terms`, `version`, `snapshot`, `snapshot_sha256`, `replaces_id`, conversion links. `quotation_lines`.

**Rules.**
- QT-01 Send = number, snapshot, PDF, share link, and an email with the link and PDF to the lead's email or the client's billing contact.
- QT-02 The public page `/d/[token]` shows the quotation with the studio's branding and lets the recipient Accept (typed name, confirming their email) or Decline (optional reason), through trusted functions.
- QT-03 An expired quotation can't be accepted; the page says so and offers to contact the studio.
- QT-04 Revise creates a new draft that supersedes the old one when sent; the old link then shows "This quotation has been updated" with the new link.
- QT-05 An accepted quotation converts into a scope (U26), an invoice (U29) or a project. Accepting one for a lead prompts converting the lead (U15).
- QT-06 Managers only; public pages are rate limited and `noindex`.

**Screens.** `/quotes` (number, client or lead, total, status, valid until); editor (recipient, lines, notes, terms, live preview); detail with an event timeline (sent, viewed, accepted); public page. Adds Quotations tabs to clients and leads; registers "Send your first quotation".

**Acceptance.**
- U23-AC-01 Send → open link → Accept: status `accepted`, the studio is told, the event timeline shows each step.
- U23-AC-02 The public link reveals nothing but that quotation, and nothing after revoke or expiry.
- U23-AC-03 Editing a sent quotation is only possible through Revise.

**Tests.** Database: public resolution and accept/decline functions. End-to-end: U23-AC-01–03; decline; revise; email in the capture outbox with PDF; axe on the public page at 360 px. Manual: PDF and email look.

**Analytics.** `quote_sent`, `quote_viewed`, `quote_accepted`, `quote_declined`, `quote_converted` (to).

**Prompts.** a) data, send, public functions · b) editor, detail, public page.

---

### U24 — Contracts and e-signature
`Phase 5 · Week 3 · M · Depends on: U14, U22 · Sources: A-02, A-09, §3.6 (Contract)`

**Goal.** A studio signs a service contract, retainer agreement or NDA with each client once, electronically, through the portal.

**Data.**
- `contract_templates` — `name`, `kind` (`service_contract`/`retainer_agreement`/`nda`/`other`), `body_json` with merge fields, `active`.
- `contracts` — `client_id`, `template_id`, `title`, `number`, `status`, `effective_date`, rendered `snapshot`, `snapshot_sha256`, PDF. Signatures use `signatures` (U22).
- Merge fields (fixed list; unknown fields are refused on save): studio legal name, address, GSTIN; client name, address, GSTIN; contact name; effective date; today's date.

**Rules.**
- CN-01 Sending needs a client contact with portal access; if there isn't one, the send dialog grants it (U14) in the same step.
- CN-02 Sending = the sender's typed-name signature and consent, merge fields resolved, snapshot frozen and hashed, PDF rendered, client emailed.
- CN-03 The client signs in the portal through a trusted function: typed full name, consent checkbox (versioned text), IP and user agent recorded, and the snapshot hash checked.
- CN-04 The signed PDF ends with an audit page: who signed, when, from which IP, and the document hash.
- CN-05 Before the client signs, the studio can void; the client can decline with a reason. A signed contract never changes; a new one replaces it.
- CN-06 A client's signed contract can be referenced by its scopes (U26).

**Screens.** Contract templates (under `/contracts/templates`); `/contracts` list; create from template with preview; detail with signature status; portal Documents › contract page (read, then sign) designed for phones; `SignaturePanel`.

**Acceptance.**
- U24-AC-01 Studio sends → client signs in the portal → status `signed`, PDF with the audit page, studio told.
- U24-AC-02 Signing fails if the document changed after it was sent (hash mismatch).
- U24-AC-03 A different client's contact can't open or sign the contract.

**Tests.** Unit: merge-field rendering and unknown-field refusal. Database: sign function (right contact, right status, hash). End-to-end: U24-AC-01–03; decline; void; axe at 360 px. Manual: PDF audit page; lawyer review of the consent wording (A-09).

**Analytics.** `contract_sent`, `contract_signed`, `contract_declined`.

**Prompts.** a) templates, data, sign function · b) studio and portal screens.

---

### U25 — Price cards and package requests
`Phase 5 · Week 3 · M · Depends on: U15, U21, U22, U24 · Sources: confirmed catalog decision (§1.7), A-03`

**Goal.** A studio sends a page of its packages, with its service contract, and hears when someone picks one.

**Data.**
- `price_cards` — `title`, `intro_json`, ordered packages (`price_card_packages`), `contract_template_id` (optional, shown read-only), `status` (`draft`/`published`/`archived`), share link.
- `package_requests` — `price_card_id`, package snapshot (name, price, inclusions), `full_name`, `email`, `phone`, `company`, `message`, `status`, `lead_id`, `contact_id`.

**Rules.**
- PC-01 The public page `/p/[token]` shows each package with inclusions and price ("+ GST" when the studio is registered), and the contract text if attached.
- PC-02 "Choose this package" asks for name, email, phone, company and a message, then creates a package request, links it to an existing contact or lead by email or creates a lead (source `price_card`), and tells the studio. It never creates an agreement or invoice (A-03).
- PC-03 Turnstile and rate limits on the public form.
- PC-04 The request keeps a snapshot of the package as it was chosen.
- PC-05 From a request, the studio can create a quotation or scope prefilled with the package, or close the request.

**Screens.** `/price-cards` list; editor (pick and order packages, intro, contract template, preview, publish, copy link, email to a lead or contact); public page; package requests as a tab in Leads, plus on the lead's page.

**Acceptance.**
- U25-AC-01 Picking a package on the public page creates one request and one lead, and the studio is told.
- U25-AC-02 Changing the package afterwards doesn't change the request's snapshot.
- U25-AC-03 An archived price card's link shows "This price card is no longer available."

**Tests.** Database: public function and request insert. End-to-end: publish → open link → choose → request appears → convert to quotation; bot protection present; axe at 360 px.

**Analytics.** `price_card_published`, `price_card_viewed`, `package_requested`, `package_request_converted`.

**Prompts.** a) data, public functions, request flow · b) editor, public page, requests list.

---

### U26 — Scopes of work
`Phase 5 · Week 3 · L · Depends on: U17, U24 · Sources: project-doc "The rule everything rests on", §3.6 (Scope, Schedule item), A-02`

**Goal.** The agreed scope, price and payment schedule for one project, signed by the client, which then creates the project and drives its invoices.

**Data.**
- `scopes` — `client_id`, `project_id`, `title`, `number`, `status`, `current_version`, `create_project_on_sign` (default on), `terms_mode` (`standard`/`contract`), `contract_id`.
- `scope_versions` — `version_no`, content (summary, deliverables, exclusions, revision policy, timeline milestones with dates, lines, totals, payment schedule, terms), `snapshot_sha256`, `sent_at`, `signed_at`.
- `scope_schedule_items` — `position`, `label`, basis (`percent_bp` or `amount_paise`), `amount_paise`, `trigger` (`on_signing`/`on_milestone`/`manual`/`on_date`), `milestone_id`, `due_on`, `status` (`pending`/`ready`/`invoiced`), `invoice_id`.

**Rules.**
- SW-01 Schedule amounts add up exactly to the scope total: every item except the last is rounded down to the paisa, and the last item takes the remainder. Default: 50% on signing, 50% "before final files" (manual trigger).
- SW-02 Sending needs portal access (as CN-01), includes the studio's signature, freezes the version and renders the PDF.
- SW-03 The client signs in the portal with the U24 mechanism.
- SW-04 Signing runs one trusted transaction: record the signature; if `create_project_on_sign`, create the project and its milestones from the timeline (or link the chosen project); link `on_milestone` items to those milestones; mark `on_signing` items `ready`.
- SW-05 Withdrawing a sent scope starts a new draft version and cancels the pending signature; the client is told.
- SW-06 Changing a signed scope creates a new version that must be signed. Invoiced schedule items can't change. On signing, new milestones are added; milestones with tasks are never deleted.
- SW-07 Terms: the standard terms from settings (snapshotted) or a reference to the client's signed contract.
- SW-08 A schedule item becomes `ready` on signing, when its milestone completes, on its date (daily job), or when a manager marks it. Ready items show on the scope and on the dashboard as "Invoices to raise". Nothing is invoiced automatically.
- SW-09 A scope can start from an accepted quotation or a package request (lines prefilled).

**Screens.**
- `/scopes` list; scope builder with sections: summary, deliverables, exclusions, revisions, timeline, pricing lines, payment schedule (percent or amount, live check that it adds up), terms, preview.
- Scope detail: versions, signature status, schedule items with status (the Raise invoice action arrives in U29).
- Portal: scope page to read and sign (reuses U24).

**Acceptance.**
- U26-AC-01 A ₹1,00,001 scope split 50/50 gives ₹50,000.50 and ₹50,000.50; a ₹1,00,000.01 scope gives ₹50,000.00 and ₹50,000.01.
- U26-AC-02 Client signs → project with milestones exists → the on-signing item is `ready`, all in one transaction (if any step fails, nothing is saved).
- U26-AC-03 A signed scope's content can't be edited; Amend creates version 2 for signing.
- U26-AC-04 Completing a milestone makes its linked schedule item `ready`.

**Tests.** Unit: schedule split and trigger rules. Database: sign function atomicity (force a failure mid-way), policies for client role. End-to-end: quotation → scope → send → client signs → project → item ready; withdraw and resend; amend; axe at 360 px on the portal page.

**Analytics.** `scope_sent`, `scope_signed`, `scope_amended`, `schedule_item_ready` (trigger).

**Prompts.** a) data, schedule domain, sign transaction · b) builder and detail · c) triggers job, amend and withdraw, portal page.

---

### U27 — Invoices: draft and issue
`Phase 6 · Week 4 · L · Depends on: U22, U17 · Sources: §2.15, §3.6 (Invoice), §3.7, A-08, A-13 (**blocking for beta**)`

**Goal.** Correct GST tax invoices that, once issued, never change.

**Data.**
- `invoices` — `kind` (`tax`/`retainer`), `client_id`, `project_id`, `schedule_item_id`, `quotation_id`, `number`, `status`, `issue_date`, `due_date`, `place_of_supply_state`, `supply_type` (`intra`/`inter`/`none`), totals (`subtotal`, `discount`, `taxable`, `cgst`, `sgst`, `igst`, `total`, all `_paise`), cached `amount_paid_paise`, `tds_paise`, `amount_credited_paise` (triggers only, from U30 and U31), `balance_paise` (generated), `notes`, `terms`, `snapshot`, `snapshot_sha256`, `pdf_status`, `pdf_path`, `version`, `issued_by`, `issued_at`.
- `invoice_lines` — `position`, `description`, `sac_code`, `quantity_milli`, `unit`, `rate_paise`, `discount_bp`, `taxable_paise`, `gst_rate_bp`, `cgst_paise`, `sgst_paise`, `igst_paise`, `line_total_paise`, `source_type` (`catalog`/`schedule`/`time`/`expense`/`quotation`/`manual`), `source_id`.
- Active-client usage now counts clients with an unpaid invoice.

**Rules.**
- IV-01 Drafts are editable with optimistic locking. Only drafts can be deleted.
- IV-02 Issuing needs: the studio's legal name, address and state (and GSTIN if registered); the client's billing address and state; at least one line; a total above zero. If something is missing, the dialog names it and links to where it's fixed.
- IV-03 Issue = number from the series for its kind, snapshot frozen and hashed, lines locked, `invoice/issued` event (PDF job). One trusted transaction.
- IV-04 An issued invoice's content can't change (trigger). Mistakes are fixed with a credit note (U31) and a new invoice.
- IV-05 Due date = issue date + payment terms (default from settings, editable on the draft). Overdue is derived (LB-02).
- IV-06 Place of supply defaults to the client's billing state and is editable on the draft; supply type is computed from it.
- IV-07 The snapshot and PDF carry: studio legal name, address and GSTIN; "Tax Invoice" (or "Invoice" if unregistered); number and date; client name, address and GSTIN (if any); place of supply with state name and code; per line: description, SAC, quantity and unit, rate, taxable value, GST rate and amount by head; totals; amount in words (Indian system: lakh, crore); "Tax payable on reverse charge: No"; authorised signatory block; payment details with UPI QR for the total. **The CA confirms this list before beta (A-13).**
- IV-08 Domestic clients only (A-08).
- IV-09 Duplicate creates a new draft. Archived clients can't be invoiced. Managers only.

**Screens.**
- `/invoices`: number, client, project, issue date, due date, total, balance, status pill (Draft, Unpaid, Partly paid, Paid, Overdue, Cancelled, Converted); filters (status, client, date range, overdue); outstanding total for the current filter.
- Editor: client, project, dates, place of supply, `LineItemsEditor`, notes, terms, live preview.
- Detail: PDF, event timeline, and actions: Issue, Send (U28), Record payment (U30), Credit note (U31), Duplicate.
- Adds Invoices tabs to clients and projects.

**Acceptance.**
- U27-AC-01 Issuing without business details is refused and links to Settings.
- U27-AC-02 After issue, a direct update to any content column is refused by the database.
- U27-AC-03 The issued PDF has every field in IV-07, for an intra-state, an inter-state and an unregistered-studio invoice.
- U27-AC-04 Two drafts issued at the same moment get consecutive numbers.

**Tests.** Unit: amount in words; issue preconditions. Database: immutability trigger; issue function concurrency; matrix. Integration: issue → PDF job → `pdf_status = ready`. End-to-end: create → preview → issue → PDF; delete draft; duplicate; axe. Manual: PDF review with the CA.

**Analytics.** `invoice_created` (source), `invoice_issued` (kind, supply type).

**Prompts.** a) data, triggers, issue function · b) list and editor · c) detail page and invoice PDF template.

---

### U28 — Sending invoices and the portal invoice view
`Phase 6 · Week 4 · M · Depends on: U27, U14 · Sources: confirmed money flow (§1.7)`

**Goal.** The client gets the invoice by email and in the portal, with everything needed to pay directly.

**Scope.**
- Send: to the billing contact, optional CCs, a message, the PDF attached, and a link (the portal if the contact has access, otherwise a public share link). Resend. "Mark as sent" for invoices shared another way. Events logged.
- Portal Invoices (when "show invoices" is on): issued invoices only, with balance, due date and status. Invoice page: PDF download and `PaymentDetails`.
- Public invoice view on `/d/[token]` for clients without portal access.

**Rules.**
- SN-01 Only issued invoices can be sent.
- SN-02 `PaymentDetails` shows a UPI QR built from `upi://pay?pa=…&pn=…&am=…&cu=INR&tn=<invoice number>` with the **current balance**, plus copyable UPI ID and bank details. No QR when the balance is zero or no UPI ID is set.
- SN-03 The PDF's QR uses the total at issue (it's frozen); the portal's QR uses the live balance.
- SN-04 There is no "I've paid" button for clients (confirmed). The studio records payments (U30).
- SN-05 A retainer invoice is labelled "Retainer invoice — advance payment request".
- SN-06 Email from the studio's name with reply-to the studio.

**Acceptance.**
- U28-AC-01 The email arrives with the PDF and a working link.
- U28-AC-02 The QR scans in GPay, PhonePe and Paytm with the right payee, amount and note (manual).
- U28-AC-03 With "show invoices" off, the portal has no Invoices item and invoice URLs are a 404.
- U28-AC-04 Client B can't open client A's invoice by URL or share token.

**Tests.** Unit: UPI link builder (encoding, amount format). End-to-end: send → capture outbox → portal invoice page; public link; setting off; axe at 360 px. Manual: U28-AC-02, email in Gmail and Outlook.

**Analytics.** `invoice_sent` (channel), `invoice_viewed` (by client).

**Prompts.** a) send flow and public view · b) portal invoices and payment details.

---

### U29 — Raising invoices from schedules, quotations and time; retainer invoices
`Phase 6 · Week 4 · M · Depends on: U26, U27 · Sources: project-doc "The rule everything rests on", confirmed retainer decision (§1.7), A-13`

**Goal.** Invoices are raised from what's already recorded, never retyped.

**Scope.**
- **From a ready schedule item:** "Raise invoice" opens a prefilled draft (e.g. "Brand refresh — Advance 50%", amount, SAC from the scope). On issue the item becomes `invoiced`.
- **From an accepted quotation:** lines copied.
- **From time:** pick unbilled billable time entries on a project, grouped by task or person, priced at the project's hourly rate (a project setting, or a chosen hourly service). Entries are reserved by the draft and locked on issue.
- **Retainer invoice (advance):** `kind = retainer`, series `RET`. Shows the amount payable including expected GST, with a note that a tax invoice follows. Payments can be recorded against it (U30). **Convert to tax invoice** creates a tax-invoice draft with the same lines; on issue, its payments move to the tax invoice and the retainer becomes `converted`.
- Project **Money** tab (managers): contracted value (signed scope), invoiced, received, outstanding, schedule items with status, unbilled time. U32 adds expenses and margin.

**Rules.**
- RS-01 A schedule item has at most one invoice that isn't cancelled.
- RS-02 A time entry is on at most one invoice. Deleting the draft or cancelling the invoice releases it.
- RS-03 Converting a retainer moves its allocations in the same transaction as issuing the tax invoice.
- RS-04 A draft raised from a schedule item can be edited, with a warning when the amount differs from the scope.
- RS-05 How advances are taxed is confirmed by the CA before beta (A-13); this unit implements the flow above unless the CA says otherwise.

**Acceptance.**
- U29-AC-01 Raising the advance from a signed 50/50 scope gives an invoice for exactly the first item's amount, and the item shows `invoiced` after issue.
- U29-AC-02 The same time entry can't be added to a second invoice.
- U29-AC-03 Converting a retainer with a ₹50,000 payment issues a tax invoice already showing ₹50,000 paid.

**Tests.** Database: uniqueness and release rules; conversion transaction. Integration: each source creates the right lines. End-to-end: schedule → invoice; time → invoice; retainer → payment → convert; Money tab figures; axe.

**Analytics.** `invoice_created` (source: schedule, quotation, time, retainer conversion).

**Prompts.** a) sources and reservations · b) retainer flow and Money tab.

---

### U30 — Payments ledger
`Phase 6 · Week 4 · M · Depends on: U27 · Sources: confirmed money flow and ledger decisions (§1.7), A-14`

**Goal.** Every rupee in or out is one ledger record, allocated to what it pays for.

**Data.**
- `payments` — `direction` (`in`/`out`), `client_id` (in), `project_id`, `payment_date`, `amount_paise`, `method` (`upi`, `bank_transfer`, `cash`, `cheque`, `card`, `other`), `reference`, `notes`, `receipt_number` (in), `status` (`recorded`/`voided`), `void_reason`, `recorded_by`.
- `payment_allocations` — `payment_id`, exactly one of `invoice_id` / `expense_id`, `amount_paise`, `tds_paise` (invoice allocations only).
- Triggers keep `invoices.amount_paid_paise` and `tds_paise` current.

**Rules.**
- PY-01 From an invoice, **Mark as paid** opens a dialog prefilled with the balance; changing the amount makes it a part payment. One transaction creates the payment and its allocation (confirmed flow).
- PY-02 From the Payments page, one payment can be allocated across several open invoices of the same client (oldest first by default).
- PY-03 Per allocation, cash + TDS ≤ the invoice's balance. Total allocations ≤ the payment amount. Any remainder is unallocated client credit that can be allocated later.
- PY-04 TDS deducted by the client is recorded per allocation. An invoice is paid when paid + TDS + credited equals its total.
- PY-05 Recorded payments can't be edited except for notes. Corrections are a void (reason required, audited) and a new record.
- PY-06 Incoming payments get a receipt number; "Email receipt to client" (default on) sends a receipt PDF.
- PY-07 Outgoing payments are created by expenses (U32) only in the MVP.
- PY-08 Allocation runs inside a trusted function that locks the invoice row, so two simultaneous payments can't overpay it. Managers only; clients see only the invoice's paid status.

**Screens.** `/payments` ledger (date, direction, client or project, method, reference, in, out, unallocated), filters, totals; Record payment sheet with an allocations table and TDS column; payment detail with allocations and Void; Payments section and Mark as paid dialog on the invoice.

**Acceptance.**
- U30-AC-01 ₹56,640 invoice: ₹30,000 received → Partly paid, balance ₹26,640; ₹26,640 more → Paid.
- U30-AC-02 ₹1,18,000 invoice paid as ₹1,08,000 plus ₹10,000 TDS → Paid.
- U30-AC-03 Allocating more than the balance is refused; two concurrent payments can't overpay.
- U30-AC-04 Voiding a payment returns the invoice to its previous status and writes an audit entry.

**Tests.** Unit: allocation rules. Database: trusted function, triggers, concurrency, matrix. Integration: receipt email. End-to-end: U30-AC-01–04; multi-invoice allocation; unallocated credit later allocated; axe.

**Analytics.** `payment_recorded` (method, has_tds, partial), `payment_voided`.

**Prompts.** a) data, triggers, trusted function, receipt · b) ledger page, sheets, invoice integration.

---

### U31 — Credit notes
`Phase 6 · Week 4 · S · Depends on: U30 · Sources: §3.6, §3.7, A-13`

**Goal.** Issued invoices are corrected or cancelled the compliant way.

**Data.** `credit_notes` — `invoice_id`, `client_id`, `number`, `issue_date`, `reason_kind` (`cancellation`/`correction`/`discount`), `reason`, totals, `snapshot`, PDF. `credit_note_lines`. A trigger keeps `invoices.amount_credited_paise` current.

**Rules.**
- CR-01 Only for issued tax invoices.
- CR-02 The amount can't exceed the invoice's unpaid balance (refunds are post-MVP). A full cancellation is allowed only when nothing has been paid, and sets the invoice to `cancelled`.
- CR-03 The tax split follows the original invoice's supply type.
- CR-04 Numbered at issue, immutable, rendered to PDF, can be emailed. The PDF names the original invoice's number and date.

**Acceptance.** U31-AC-01 Cancelling an unpaid invoice with a credit note sets it to Cancelled and its balance to zero; trying it on a paid invoice is refused.

**Tests.** Unit: credit totals and split. Database: limits, trigger. End-to-end: partial and full credit notes; PDF; axe.

**Analytics.** `credit_note_issued` (reason kind).

**Prompts.** One.

---

### U32 — Expenses
`Phase 6 · Week 4 · M · Depends on: U30, U17 · Sources: confirmed expense decision (§1.7), A-14`

**Goal.** Record what a project cost out of pocket, and bill it back when the client should pay.

**Data.**
- `expense_categories` — seeded (Software, Stock assets, Printing, Travel, Food, Contractor, Other), editable.
- `expenses` — `project_id` (required), `client_id` (copied), `expense_date`, `category_id`, `vendor`, `description`, `amount_paise` (total paid), `gst_paise` (optional, for information), `paid_by_user_id`, `billable`, `invoice_line_id`, `status`, `payment_id`. (Receipt upload is added by U34.)

**Rules.**
- EX-01 Every expense belongs to a project (confirmed).
- EX-02 Recording an expense creates an outgoing payment and its allocation in the same transaction (A-14).
- EX-03 Billable expenses can be added to a client invoice draft as lines ("Reimbursable: …"), with the GST treatment the CA confirms (A-13).
- EX-04 A billed expense is locked; voiding it is refused until the invoice line is credited.
- EX-05 Members can record expenses on their projects and see their own; managers see all.
- EX-06 The project Money tab adds expenses and margin (received − expenses; invoiced − expenses).

**Screens.** `/expenses` list with filters; New expense sheet; project Money tab section; "Add billable expenses" in the invoice editor.

**Acceptance.**
- U32-AC-01 Recording a ₹2,500 expense adds a ₹2,500 "out" row to the ledger.
- U32-AC-02 A billable expense added to an invoice and issued shows as Billed and can't be voided.
- U32-AC-03 A Member can't record an expense on a project they're not on.

**Tests.** Database: transaction, matrix. End-to-end: U32-AC-01–03; Money tab margin; axe.

**Analytics.** `expense_recorded` (category, billable), `expense_billed`.

**Prompts.** a) data, transaction, policies · b) screens and invoice integration.

---

### U33 — Payment reminders
`Phase 6 · Week 4 · S · Depends on: U28, U30 · Sources: project-doc "How it works", pricing `invoices.reminders``

**Goal.** Polite reminders go out on schedule, so the studio doesn't chase by hand.

**Data.** `reminder_log` (invoice, stage, sent at; unique per invoice and stage); `invoices.reminders_paused`.

**Rules.**
- RM-01 Workspace switch in settings (default on) and the plan feature `invoices.reminders`.
- RM-02 Stages: 3 days before due, on the due date, and 3, 7 and 14 days after.
- RM-03 Only issued invoices (tax or retainer) with a balance above zero and a billing contact email.
- RM-04 Pause per invoice. Reminders stop as soon as the invoice is paid or cancelled.
- RM-05 A daily job at 10:00 workspace time; one email per invoice per stage, however often the job runs.
- RM-06 The email shows the balance, due date, a link and the PDF, from the studio's name.

**Acceptance.** U33-AC-01 An invoice due 12 Nov gets reminders on 9, 12, 15, 19 and 26 Nov and none after it's paid.

**Tests.** Unit: stage selection by date and time zone. Integration: job run twice sends once per stage. End-to-end: pause and resume; email in the capture outbox.

**Analytics.** `reminder_sent` (stage).

**Prompts.** One.

---

### U34 — Files and the Docs hub
`Phase 7 · Week 5 · M · Depends on: U27, U24 · Sources: §2.13, confirmed Docs decision (§1.7)`

**Goal.** Files live with the work they belong to, and every document and file can be found in one place.

**Data.** `files` — linked entity (client, contact, lead, project, task, expense, message), `client_id`, `name`, `size_bytes`, `mime_type`, `storage_path`, `visibility` (`internal`/`client`), `release_on_invoice_id`, `uploaded_by_user_id`, `uploaded_by_client`, `archived_at`. A trigger maintains workspace storage usage. Storage policies on the bucket. View `documents_index` (security invoker) listing generated documents with type, number, client, project, date and status.

**Rules.**
- FL-01 Upload limits from §2.13. The server checks `storage.gb` before handing out a signed upload URL.
- FL-02 Only project- and client-linked files can be client-visible.
- FL-03 **Released on payment:** a file can be locked to an invoice. The client sees it listed as "Available once INV/26-27/0004 is paid" and can download it only when that invoice's balance is zero.
- FL-04 Clients can upload to their own projects; their uploads are client-visible.
- FL-05 Archiving removes a file from lists; archived files are deleted from storage after 30 days and stop counting towards usage.
- FL-06 Adds a receipt field to expenses (U32).
- FL-07 The Docs hub shows generated documents to managers only (A-05); members see files on their projects.

**Screens.** `FileUploader` and `FileList`; Files tabs on clients and projects and in the task drawer; `/docs` with tabs All · Quotations · Contracts · Scopes · Invoices · Credit notes · Files, filtered by client, project, date and status.

**Acceptance.**
- U34-AC-01 A client can't download an internal file or another client's file, by URL or storage path.
- U34-AC-02 A file released on payment becomes downloadable for the client the moment the invoice is paid.
- U34-AC-03 Uploading past the storage limit is refused before any bytes are sent.

**Tests.** Database: storage object policies; usage trigger; matrix. End-to-end: upload, toggle visibility, client download, release lock, client upload, limit, Docs hub filters; axe; 360 px.

**Analytics.** `file_uploaded` (by client or staff, size bucket), `file_downloaded`.

**Prompts.** a) data, storage policies, upload and download routes · b) components, tabs, Docs hub.

---

### U35 — Portal completion
`Phase 7 · Week 5 · M · Depends on: U20, U28, U34 · Sources: §1.3 client side, PG-02 §5.2`

**Goal.** The client side of the main journey works end to end on a phone.

**Scope.**
- Portal home **Needs your attention**: documents to sign, work waiting for approval, invoices due or overdue (if invoices are shown), new files.
- Project page: progress, milestones, work to approve, files, recent updates.
- Documents: quotations sent to this client, contracts and scopes (to sign and signed), invoices and credit notes (if shown), each with its PDF.
- Every client email links straight to the right portal page.

**Rules.**
- PO-01 Nothing internal is ever shown.
- PO-02 The counts on home come from the same read models as the pages they link to.
- PO-03 Portal pages never call plan gates (pricing principle 2).

**Acceptance.** U35-AC-01 At 360 px, a client goes from email link → sign the scope → approve a deliverable → open the invoice and see the UPI QR → download a released file, without help.

**Tests.** End-to-end: U35-AC-01; each portal page's axe scan; lapsed-studio case.

**Analytics.** `portal_action` (sign, approve, request changes, download).

**Prompts.** a) home and project page · b) documents page and email deep links.

---

### U36 — Project messages
`Phase 7 · Week 5 · M · Depends on: U35 · Sources: memory note "portal = progress + communication", §2.5`

**Goal.** One conversation per project between the studio and its client, instead of WhatsApp.

**Data.** `threads` (one per project, `client_id`), `messages` (`thread_id`, `author_user_id`, `author_kind`, `body_text`, `edited_at`, `deleted_at`), `thread_reads` (user, last read at). Attachments are files linked to the message (U34).

**Rules.**
- MS-01 Studio staff on the project and the client's portal contacts take part, when "allow messages" is on.
- MS-02 On the studio side the thread is labelled "Visible to <client name>", so nobody mistakes it for an internal note.
- MS-03 Authors can edit or delete their own message for 15 minutes; deleted messages show "Message deleted".
- MS-04 New messages arrive live (Supabase Realtime, which applies the same database policies), with a refresh fallback.
- MS-05 Unread counts per thread. People who haven't read a message within 10 minutes get one email (debounced job); staff can turn this off (U37).

**Screens.** `MessageThread` in the project's Messages tab and in the portal; portal Messages page listing the client's threads.

**Acceptance.**
- U36-AC-01 A message sent by the client appears for the studio without a refresh.
- U36-AC-02 A client of another project or client can't read or post in the thread.
- U36-AC-03 With "allow messages" off, the thread is hidden from the client and posting is refused.

**Tests.** Database: matrix including the setting. End-to-end: two browser contexts exchanging messages; edit window; attachments; unread email; axe at 360 px.

**Analytics.** `message_sent` (author kind).

**Prompts.** a) data, policies, realtime · b) components and pages.

---

### U37 — Notifications centre and preferences
`Phase 8 · Week 5 · M · Depends on: U36 · Sources: §2.11`

**Goal.** Studio people hear about what needs them, in the app and by email, and can turn email off.

**Data.** `notifications` (recipient, workspace, type, linked entity, title, body, read at), `notification_prefs` (user, workspace, type, email on/off).

**Event catalogue.**

| Type | Recipients | Email by default |
|---|---|---|
| `task_assigned` | Assignee | On |
| `task_review_requested` | Managers on the project | On |
| `task_changes_requested` / `task_approved` | Assignee | On / Off |
| `client_review_submitted` | Assignee and project lead | On |
| `document_signed` / `document_declined` | Managers | On |
| `quote_accepted` / `quote_declined` | Managers | On |
| `package_requested` | Managers | On |
| `invoice_overdue` (first day) | Managers | On |
| `message_received` | Project staff except the author | Debounced (U36) |
| `invite_accepted` | Inviter | Off |
| `follow_up_due` | Assignee or lead owner | Daily digest, 09:00 |
| `trial_ending` (3 days left) | Owner | On |

Client-facing emails (documents sent, work ready for approval, invoices, reminders, receipts, messages) are transactional and always sent.

**Rules.**
- NT-01 Notifications are created by one subscriber job per event, never inside use cases.
- NT-02 The bell shows a live unread count. Mark one or all as read.
- NT-03 Notifications older than 90 days are deleted.
- NT-04 U20's direct staff emails move into this system.

**Screens.** `NotificationBell` in the top bar; `/notifications`; Settings › Notifications (per-type email switches).

**Acceptance.** U37-AC-01 Turning off `task_assigned` email stops the email but keeps the in-app notification.

**Tests.** Integration: each event creates the right notifications once. End-to-end: bell count updates live; preferences; axe.

**Analytics.** `notification_clicked` (type).

**Prompts.** a) data, subscriber, catalogue, digest · b) bell, page, preferences.

---

### U38 — Global search
`Phase 8 · Week 5 · M · Depends on: U34 · Sources: confirmed search decision (§1.7), §3.1 Search`

**Goal.** Find any record from anywhere with ⌘K / Ctrl K.

**Scope.**
- Searchable: clients, contacts, leads, projects, tasks, quotations, contracts, scopes, invoices (by number, client name or exact amount, e.g. "56640" or "56,640"), services, packages, file names, note text.
- `search_tsv` generated columns and GIN indexes; trigram indexes on names; `private.search(query, per_type_limit)` (security invoker) returning type, ID, title, subtitle, link and rank.
- `CommandPalette`: grouped results, keyboard navigation, recent items (per user, per workspace, in local storage), quick actions (New client, New quotation, New invoice, New task) filtered by role.

**Rules.**
- SR-01 Results come through the database policies, so nobody finds what they can't open.
- SR-02 At least 2 characters; 200 ms debounce; rate limited.
- SR-03 Up to 5 results per type; "See all" opens that type's list with the query applied.
- SR-04 No global search in the portal. Messages aren't searched in the MVP.

**Acceptance.**
- U38-AC-01 A Member searching an invoice number gets no result.
- U38-AC-02 Typing an exact invoice total finds that invoice.
- U38-AC-03 With 50,000 records in a workspace, 95% of searches return in under 300 ms locally.

**Tests.** Database: per-role results; outsider gets nothing. End-to-end: palette by keyboard only; quick actions; axe. Script: seeded performance check for U38-AC-03.

**Analytics.** `search_used` (result type clicked, result position).

**Prompts.** a) search columns, indexes, function · b) command palette.

---

### U39 — Dashboard and progress metrics
`Phase 8 · Week 5 · M · Depends on: U30, U20 · Sources: confirmed task-metrics decision (§1.7), final design (prototype: Dashboard)`

**Goal.** One screen that tells the founder where money and work stand, and what needs them today.

**Scope.**
- **Money:** Outstanding · Overdue (count and amount) · Received this month · Invoices to raise (ready schedule items) · Unbilled time · Expenses this month.
- **Needs attention:** overdue invoices, invoices to raise, documents sent but unsigned for 3+ days, work waiting for review, follow-ups due today, new package requests, timers running longer than 7 days.
- **Progress metrics (confirmed):** per project, milestone progress and overdue tasks; on-time completion rate (tasks completed by their due date ÷ tasks completed, last 30 days); planned against actual (planned end vs completed at; planned duration vs working time); per person, active, overdue and completed-this-week tasks.
- **Charts (`MiniChart`, plain SVG, no new library):** receivables by age (0–30, 31–60, 61–90, 90+ days overdue); money in and out over six months.
- Setup checklist until complete (U09).
- Members: their own metrics on My work.

**Rules.**
- DB-01 Every figure comes from the same view or function its list page uses. No second calculation.
- DB-02 Clicking a figure opens the filtered list that adds up to the same number.
- DB-03 Periods ("this month", "today") use the workspace's time zone.

**Acceptance.**
- U39-AC-01 For seeded data, each money figure equals the total of the list it links to.
- U39-AC-02 The dashboard loads in under one second with a year of seeded data for a 10-person studio.

**Tests.** Integration: U39-AC-01 for every figure. End-to-end: links from figures; member view; axe; 360 px. Script: U39-AC-02.

**Analytics.** `dashboard_viewed`, `dashboard_item_clicked` (item).

**Prompts.** a) views and functions behind every figure · b) dashboard UI and charts.

---

### U40 — Recurring retainer invoices
`Phase 9 · Complete · M · Depends on: U29, U33 · Sources: confirmed retainer decision (both kinds), pricing `invoices.recurring``

**Goal.** Monthly or quarterly retainers bill themselves on schedule.

**Data.** `recurring_profiles` — `client_id`, `project_id`, `title`, line template, `frequency` (`monthly`/`quarterly`/`yearly`), `day_of_month` (1–28), `start_date`, `end_date` or `occurrences`, `next_run_on`, `mode` (`draft`/`issue_and_send`), `status` (`active`/`paused`/`ended`), optional `contract_id` (the signed retainer agreement).

**Rules.**
- RC-01 A daily job at 07:00 workspace time creates the invoice for each profile due that day, once per profile per period.
- RC-02 `draft` (default) creates a draft and tells managers; `issue_and_send` issues and emails it.
- RC-03 Lines and GST are computed at generation time with the current settings.
- RC-04 Pause and resume; a profile ends after its end date or occurrence count.
- RC-05 Needs `invoices.recurring`.

**Acceptance.** U40-AC-01 A monthly profile on day 5 creates exactly one invoice each 5th, even if the job runs twice.

**Tests.** Unit: next-run calculation (month ends, quarters). Integration: job idempotency; both modes. End-to-end: create, pause, resume.

**Analytics.** `recurring_profile_created`, `recurring_invoice_generated` (mode).

**Prompts.** a) data, schedule domain, job · b) screens.

---

### U41 — Time adjustment requests
`Phase 9 · Complete · S · Depends on: U19 · Sources: A-12 — build only if confirmed`

**Goal.** A member who forgot to press Start or Complete can ask a manager to fix the time.

**Rules.**
- TA-01 A member requests a change to an entry's start or end, or a missing entry, with a reason.
- TA-02 A manager approves (the entry updates with `source = adjusted`, audited) or rejects with a comment.
- TA-03 Invoiced entries can't be adjusted.

**Acceptance.** U41-AC-01 An approved request changes the entry's working time and shows who approved it and why.

**Tests.** Database: matrix. End-to-end: request → approve; request → reject.

**Analytics.** `time_adjustment_requested`, `time_adjustment_decided` (decision).

**Prompts.** One.

---

### U42 — Custom fields
`Phase 9 · Complete · L · Depends on: U13, U17 · Sources: confirmed decision (top plan only), §3.1 Custom fields`

**Goal.** Studios on the top plan add their own fields to clients, contacts and projects (then leads and tasks).

**Data.** `custom_field_definitions` — `entity_type`, `key`, `label`, `type` (text, long text, number, money, date, select, multi-select, checkbox, URL, email, phone), `options`, `required`, `position`, `archived_at`. Values in each entity's `custom_fields jsonb`.

**Rules.**
- CF-01 Values are validated on the server by a Zod schema built from the definitions (one function in `customFields/domain`).
- CF-02 Archiving a definition hides the field and keeps its values.
- CF-03 Limited by `custom_fields.limit`; available only on the top plan. After a downgrade, values stay and become read-only.
- CF-04 Select, checkbox and date fields can be filtered on in lists; text fields are searchable (U38); all are included in export (U44).

**Screens.** Settings › Custom fields per record type; `CustomFieldsForm` in create and edit forms; `CustomFieldsView` on detail pages; optional list columns and filters.

**Acceptance.** U42-AC-01 A required select field blocks saving a client until a value is chosen, in the UI and through a direct request.

**Tests.** Unit: schema builder for every type. Database: definitions policy (managers, top plan). End-to-end: define, fill, filter, archive, downgrade.

**Analytics.** `custom_field_created` (entity, type).

**Prompts.** a) definitions and validation · b) forms and detail views · c) list columns, filters, search and export.

---

### U43 — Calendar view
`Phase 9 · Complete · S · Depends on: U39`

**Goal.** See deadlines and meetings over time.

**Scope.** Month and agenda views of milestone due dates, task due dates and planned times, logged meetings and invoice due dates; filters by type, project and person; click opens the record. No external calendar sync (post-MVP).

**Acceptance.** U43-AC-01 A Member sees only items from their projects and their own to-dos.

**Tests.** End-to-end: views, filters, permissions; axe.

**Prompts.** One.

---

### U44 — Import and export
`Phase 9 · Complete · M · Depends on: U34 · Sources: A-11, project-doc "Never hold data hostage"`

**Goal.** Studios bring their spreadsheet in, and can always take everything out.

**Scope.**
- **Import (CSV):** clients, contacts, services. Upload → map columns → preview with per-row errors → import valid rows (up to 5,000) → report. Duplicates (by email, GSTIN or name) are skipped or updated, as chosen. Runs as a job; the same file twice imports once.
- **Export:** a ZIP with a CSV per record type and every issued PDF, built by a job and emailed as a signed link valid 24 hours. Owner and Admin; once per hour; audited. Also a CSV of invoices and payments for a date range, for the accountant.

**Acceptance.**
- U44-AC-01 Importing a 1,000-row file with 20 bad rows imports 980 and lists the 20 with reasons.
- U44-AC-02 The export contains every client, project, document and payment the workspace has.

**Tests.** Unit: CSV parsing and mapping. Integration: import idempotency; export completeness check. End-to-end: both flows.

**Analytics.** `import_completed` (type, rows), `export_requested`.

**Prompts.** a) import · b) export.

---

### U45 — Audit log viewer
`Phase 9 · Complete · S · Depends on: U37 · Sources: pricing `audit_log` (Agency)`

**Goal.** Agency workspaces can see who did what.

**Scope.** Settings › Activity log: entries from U04's writers with filters (person, action, record type, date) and CSV export. Read policy for managers on plans with `audit_log`.

**Acceptance.** U45-AC-01 A role change, an issued invoice and a voided payment each appear with who, when and what.

**Tests.** Database: read policy by plan. End-to-end: filters, export.

**Prompts.** One.

---

### U46 — FlowDesk subscription billing
`Phase 9 · Complete · L · Depends on: U10 · Sources: pricing-and-entitlements.md §6–§7 — **blocked until pricing is approved**`

**Goal.** Studios pay for FlowDesk.

**Scope.**
- Razorpay Subscriptions for monthly plans (UPI AutoPay or card mandate) and one-time orders for annual plans, per pricing §6.2.
- Checkout from Settings › Plan; add-ons (seats, storage).
- Webhooks: signature verified, idempotent by event ID; subscription status updates; payment failures start a 7-day grace period; lapse moves to Free (EN-02); a cancelled mandate counts as a failed payment.
- FlowDesk's own GST invoices to studios (Uniflex Labs as supplier) in a separate platform series, emailed on each payment.
- Founding-member discount and price lock (pricing §6.4).
- Deleting a workspace (U12d) cancels its subscription and mandate; nothing renews for a deleted workspace.

**Rules.**
- SB-01 Entitlements change only from verified webhook events, never from the browser's redirect.
- SB-02 Existing subscriptions keep their plan version.

**Acceptance.** U46-AC-01 In Razorpay test mode: subscribe → active; failed renewal → grace → Free; resubscribe → active, all from webhooks.

**Tests.** Unit: webhook verification. Integration: event replay is idempotent. End-to-end: checkout in test mode. Manual: CA confirms FlowDesk's own invoice format and GST registration (pricing §8).

**Analytics.** `subscription_started` (plan, cycle), `subscription_lapsed`, `addon_purchased`.

**Prompts.** a) data and webhooks · b) checkout and plan page · c) platform invoices and emails.

---

### U47 — Launch hardening
`Phase 9 · Complete · L · Depends on: all · Sources: §2.16–§2.18, §9`

**Goal.** Ready for paying customers.

**Scope.**
- **Security:** review every database policy against §3.5; Supabase security advisor clean; headers; rate limits; `pnpm audit`; secret scan; an OWASP ASVS level-1 checklist.
- **Performance:** budgets on the key pages; slow-query review; missing indexes.
- **Accessibility:** full audit of every page.
- **Data safety:** decide on point-in-time recovery; documented, tested restore.
- **Observability:** Sentry alerts, uptime check, alerts on failed jobs.
- **Legal:** Terms, Privacy Policy (DPDP Act), cookie and analytics notice, lawyer review of e-signature wording and contract templates.
- **Support:** help pages, support email, in-app help link.
- **PWA:** manifest and icons so the app can be installed on phones.

**Acceptance.** Every item in §9.1 is checked off.

**Prompts.** a) security · b) performance and accessibility · c) data safety, observability, PWA · d) legal and support content (with the founder).

---

## 8. Post-MVP backlog

| Item | Notes | Prepared by |
|---|---|---|
| Marketplace and storefront | Add-to-cart store of website templates, mockups and designs; studios sell their own for a fee. Needs Razorpay Route, seller KYC, tax collection and licence terms | §2.19 (ledger, contacts, private files, reserved keys and handles) |
| AI notetaker | Meeting bot about ₹62 per meeting-hour (Oct 2026); paid add-on | `ai.credits` reserved; meetings log (U16) |
| Flo AI assistant | | `ai.credits` |
| Issues | Needs a definition first (A-06) | Polymorphic links |
| WhatsApp notifications | Start Meta Business verification early | `notify.whatsapp` reserved; notification catalogue (U37) |
| Razorpay payment links on invoices | Studio's own account | `integrations.razorpay` reserved |
| Google Calendar sync and Meet links | Needs Google's app verification | Meetings and calendar (U16, U43) |
| Forms, Portfolio, team chat, pomodoro | From the design and module outline | — |
| Native apps (with Apple sign-in) | | Web is phone-ready |
| Foreign clients and export invoices (LUT, USD) | | Currency column, supply type |
| Tally export | | Accountant CSV (U44) |
| Microsoft sign-in | On request | Supabase provider |
| Several owned workspaces; several accounts signed in | | Switcher (U09) |
| "View as client" preview for studios | | Portal read models |
| Studio's own email sending domain | | `EmailSender` port |
| E-invoicing (IRN) | For studios above the turnover threshold | Invoice snapshot |
| Aadhaar eSign | | `signatures` table |
| Refunds and client credit from credit notes | | Ledger and credit notes |
| Custom roles and member permissions | | Permission matrix in one place |
| Holidays in working hours | | `working-time.ts` |
| Reports (profit by client, utilisation) | | Views behind the dashboard |
| Slack notifications | | Notification subscriber |
| A separate Deals module | Decided against for now | `deals` key reserved |

---

## 9. Launch checklists

### 9.1 Paid launch

- [ ] Pricing approved; U46 done; Razorpay live keys; FlowDesk's GST registration and invoice format confirmed by the CA.
- [ ] U47 done: security, performance, accessibility, restore drill, alerts.
- [ ] Terms, Privacy Policy and cookie notice reviewed by a lawyer and live.
- [ ] Email deliverability checked in Gmail and Outlook for every template.
- [ ] Support email monitored; help pages for the main journey.
- [ ] Beta studios moved to real plans with founding-member pricing.
- [ ] Production monitoring dashboards reviewed for a week with no unexplained errors.

### 9.2 Before each release

- [ ] CI green, including the nightly suite.
- [ ] Migrations reviewed for data loss; tested on a copy of production data shape.
- [ ] Changelog entry for anything users will notice.
- [ ] Smoke test on production after deploy.

### 9.3 Clienter baseline check

Clienter is the reference competitor (§1.2). Its public listing describes clients, projects, invoices, payments, meetings, team and quotations for Indian freelancers and agencies; in this plan those are U13, U17, U27–U29, U30, U16, U11/U18 and U23. Before U47, the founder lists Clienter's current modules and flows, and each is mapped to a unit here or to §8. Anything unmapped is a decision, not a silent gap.

---

## 10. Glossary

| Term | Meaning |
|---|---|
| Workspace | One studio's account in FlowDesk; the tenant |
| Freelancer / Business | The two workspace types. Freelancer: one seat, no internal review. Business: team, roles, review |
| Owner, Admin, Member | Studio roles (§3.5). Managers = Owner and Admin |
| Client | The business or person the studio works for. Also the portal role of that client's contacts |
| Contact | A person, usually at a client; may exist without one |
| Portal | The client's view of their projects, documents and invoices |
| Lead | A prospect before they become a client |
| Service / Package | Catalog items: a priced unit of work / a fixed-price bundle with inclusions |
| Price card | A public page of packages, optionally with a service contract, sent to prospects |
| Package request | A prospect's choice of a package from a price card; a lead for the studio to follow up |
| Quotation | A priced commercial offer sent by link and PDF; accepted or declined |
| Contract | A reusable agreement (service contract, retainer agreement, NDA) signed once per client |
| Scope of work | The agreed deliverables, exclusions, timeline, price and payment schedule for one project |
| Payment schedule item | One planned payment in a scope (e.g. 50% advance); becomes ready, then invoiced |
| Project / Milestone | A piece of client work / a dated stage in it |
| Task | One model for project tasks, follow-ups on any record and personal to-dos |
| Time entry / Working time | A Start-to-Complete record / the part of it inside working hours |
| Review | An approval or change request on a task, by a manager or the client |
| Tax invoice | A GST invoice for supplied services |
| Retainer invoice | (1) an advance payment request before work, converted to a tax invoice later; (2) a recurring invoice per cycle (U40) |
| Credit note | The document that reduces or cancels an issued invoice |
| Payment / Allocation | A ledger record of money in or out / the part of it applied to an invoice or expense |
| TDS | Tax deducted at source by the client before paying; counts towards settling an invoice |
| Expense | Money spent on a project, recorded as an outgoing payment |
| Place of supply | The state that decides CGST+SGST (same state) or IGST (different state) |
| SAC | Services Accounting Code shown on each invoice line |
| GSTIN | 15-character GST registration number; first two digits are the state code |
| Financial year | 1 April – 31 March; document numbers restart each year |
| Feature key / Entitlement | The name of a gated feature or limit / what a workspace's plan allows for it |
| Snapshot | The frozen copy of a sent, issued or signed document that its PDF is made from |
| Share link | A hashed, expiring public link to one document or price card |
| Record event | A line in a record's timeline written by another module ("Invoice issued") |
