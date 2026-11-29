# FlowDesk

The product decisions behind this build, with the reasoning attached. The reasoning matters more than the decision: you will hit forks this doesn't cover, and you'll need to know which way the thinking was leaning.

Read the section you need before you build something. Don't read it all at once, and don't paste it into a prompt. How it's built and in what order lives in `docs/implementation/mvp-plan.md`; detailed page behaviour lives in `docs/product/pages/`; prices and plan limits live in `docs/product/pricing-and-entitlements.md`. This file says *why*.

| | |
|---|---|
| **Status** | Draft — review required |
| **Owner** | Uniflex Labs (sole proprietorship) |
| **Last updated** | 2026-11-29 (scope brought into line with mvp-plan §1) |

## What it is

One workspace where a creative or digital studio runs its client work: leads, clients, a service catalog and price cards, quotations, contracts and scopes of work, projects and tasks, GST invoices, a payments ledger and expenses. Every one of those hangs off a client. The studio's clients get a portal where they sign, follow progress, approve work and see what they owe.

The line on the website says it best: **"Don't manage tools, just do the work."**

## The problem

A small studio in India today runs on five or six tools that don't know about each other. The brief is in a Google Doc. The rates are in a spreadsheet. The tasks are on a board. The invoice is rebuilt by hand in another app, with GST worked out on a calculator. The client is chased on WhatsApp, pays by UPI, and someone remembers to mark it paid somewhere.

Billing one milestone means opening four apps and typing numbers that were already typed once. Every retyping is a chance for the numbers to drift apart: the scope says one amount, the invoice another, and nobody notices until the client does.

The cost isn't the subscriptions. It's the hours of admin every week, and the money that arrives late because the follow-up never went out.

## Who it's for

**Creative and digital service businesses in India**: design, branding, web, content, social and marketing studios, and the freelancers who do the same work alone.

| Segment | Size | Status |
|---|---|---|
| Freelancers | 1 person, typically 3–5 clients | Supported. Freelancer workspace: no team layer |
| Small studios | 2–10 people | **Core.** The design, the pricing and the defaults are built around them |
| Growing agencies | 10–50 | Supported, but expect feature requests the MVP doesn't answer |
| Large agencies | 50+ | **Not for them.** They need single sign-on, procurement and resource planning |

The picture to hold in mind: a three-person branding studio in Mumbai. The founder sells, scopes and invoices. Two designers do the work. Their clients are small businesses who pay by UPI and reply on WhatsApp. The founder spends Sunday evening on admin.

**This description is the test every feature gets measured against.** When something tempting comes up — a Gantt chart, a permissions matrix, a deals pipeline — the question is whether that founder wants it on Monday morning. Usually they want the invoice to already be right.

## Why the existing tools don't fit

These are hypotheses from desk research. They need confirming in beta interviews.

- **Clienter** (clienter.co.in) is the closest Indian competitor: clients, projects, quotations, invoices, payments, meetings and team in one place for Indian freelancers and agencies. **Its modules and user flow are FlowDesk's baseline**; FlowDesk adds the service catalog with price cards, signed scopes that drive invoices, the payments ledger and a stronger client portal.
- **Indian invoicing and accounting tools** (Refrens and similar) are accounting-first. They do GST well but don't know about the work: the scope, the tasks, what the client approved.
- **Indian project tools** (Zoho Projects) price per user and are built for internal teams. The client isn't part of the picture.
- **Global studio tools** (Bonsai, Moxie, Plutio) are close in shape but built for the US market: priced in dollars, Bonsai per user, and not designed around GST invoices or UPI. Moxie's team plan stops at five members.
- **The real competitor is the stack they already have**: Google Docs, Sheets, WhatsApp and GPay. It's free and familiar. FlowDesk has to save enough time on the first project to be worth moving for.

## The rule everything rests on

**Every fact is entered once, in one place, and everything else reads it from there.**

- The **service catalog** holds prices. Price cards, quotations, scopes and invoices pick from it and keep a copy of what was offered.
- The **scope of work** holds what was agreed: deliverables, exclusions, milestones and the **payment schedule**. Once the client signs it, that version is fixed.
- **Invoices are raised from the payment schedule**, not typed from scratch. The default schedule is **50% advance to start, 50% balance before final files**. A studio can change the split per scope.
- **Tasks belong to a project and roll up to milestones.** Finishing a milestone's work makes its invoice ready to raise; FlowDesk prompts, never sends on its own.
- **Payments are ledger records**, allocated to the invoices they settle. "Paid" is calculated from them, never ticked by hand.
- **The client portal shows what's already recorded.** It never has its own copy of anything.

If two screens can disagree about the same number, the design is wrong.

## The other rules

**Clients never pay for FlowDesk and never get blocked by it.** A client can always open their portal, sign a scope, approve work and see what they owe, even if the studio's subscription has lapsed. Clients don't count as seats.

**FlowDesk never touches the client's money (MVP).** Clients pay the studio directly by UPI or bank transfer, using the QR code and bank details shown on the invoice and in the portal. The studio records the payment (full or part) in FlowDesk, which creates the ledger record. There is no "I've paid" button for clients. Holding money would make FlowDesk a payments business, with KYC, refunds and tax-collection duties, before it has proved it's a useful workspace.

**One workspace is one studio, and that boundary is enforced by the database.** Every row belongs to a workspace. Who can read a row is decided by a database policy, never by a filter someone remembered to add. A studio's data leaking to another studio is the one bug that ends the company.

**Never hold data hostage.** Downgrades and lapses make extra data read-only; nothing is deleted. Export is always available. The website promises this: "If you leave, you take your projects, documents and invoices with you."

**Nothing to configure on day one.** Sign-up asks for a name, a workspace type and a workspace name. GST details, logo and payment details are asked for when they're first needed, not before.

**Charge for team value, not for clients.** Prices follow seats and features. Usage that costs FlowDesk money (storage, and later WhatsApp and AI) has allowances.

## Scope

The full list, with build order, is in mvp-plan §1.4–§1.7. In short:

| Area | In the MVP |
|---|---|
| Identity | Sign-up, workspace setup, sign-in, team invites, roles (Owner, Admin, Member, Client), workspace switching |
| CRM | Clients, contacts, leads, notes, meetings log, calls log |
| Sales | Service catalog (services and packages), price cards, quotations, contracts, scopes of work, e-signature |
| Work | Projects, milestones, one task model for project tasks, follow-ups and to-dos, Start/Complete task timer, reviews and approvals, My work |
| Money | Tax invoices, retainer invoices (advance, and recurring per cycle), credit notes, payments ledger (in and out), expenses tied to projects, payment reminders |
| Client portal | Home, projects, approvals, documents, invoices, files, messages |
| Everywhere | Docs hub (every generated document and uploaded file), global search, notifications, dashboard with progress metrics, plans and limits |

Two workspace types: **Freelancer** (one seat, no approval step) and **Business** (team, approval step). India only: INR, GST invoices, UPI and bank details. Web only, usable on a phone browser. Custom fields on the top plan only.

## Out of scope, and why

| Out | Why |
|---|---|
| Marketplace and storefront | Selling templates needs money to flow through FlowDesk to charge a commission. That's a payments business. Revisit once the workspace is proven |
| AI notetaker and the Flo assistant | A meeting bot costs about ₹62 per meeting-hour. Planned as paid add-ons after launch |
| A separate Deals module | Leads cover the small-studio sales process; a pipeline for separate sales teams isn't needed yet |
| Issues | Not defined yet. Client change requests go through approvals |
| Collecting payments for studios; Razorpay payment links | See "FlowDesk never touches the client's money" |
| WhatsApp notifications | Every message costs money and Meta verification takes time. Start verification early; ship after launch |
| Google Calendar sync, Meet links, Forms, Portfolio, team chat, pomodoro | Useful, but not on the main path from lead to paid invoice |
| Native mobile apps | Web first. A native app follows launch; Apple sign-in arrives with it |
| Countries other than India; export invoices | Currency, tax and invoice formats differ |
| Agencies of 50+ | Single sign-on, procurement and resource planning are a different product |
| Phone OTP, GitHub sign-in | Indian SMS needs DLT registration and costs per message; developers aren't the audience. Microsoft sign-in on request |
| More than one owned workspace per account | Rarely needed at launch; complicates every access check |

## How it works

The main path for a studio, start to finish:

1. **Set up.** The owner signs up, names the workspace, picks Business or Freelancer. The dashboard shows a short setup checklist.
2. **Win the work.** A lead comes in. The studio sends a price card of packages (with its service contract) or a quotation. The client picks a package or accepts the quotation.
3. **Agree it.** The client signs the service contract once, and a scope of work for this project, in the portal. The signed scope creates the project and its milestones.
4. **Raise the advance invoice** from the scope's schedule. GST is calculated. The client pays by UPI or bank transfer; the studio records the payment.
5. **Do the work.** Tasks are assigned. **Start** begins the timer and **Complete** stops it. In a Business workspace, an Admin approves finished work before the client sees it as done; work that needs the client's sign-off goes to them for approval.
6. **The client follows progress** in the portal, approves work and messages the studio.
7. **Record what it cost.** Out-of-pocket expenses are recorded against the project and can be billed back.
8. **Raise the balance invoice.** Final files are released once it's paid. The project closes with its numbers: contracted, invoiced, received, spent.

Reminders go out on schedule for unpaid invoices, so the founder doesn't chase by hand.

## Built for India

- **GST.** Invoices carry the fields Indian clients and accountants expect. Amounts come from the project, never retyped. TDS deducted by clients is recorded with the payment.
- **Payments.** UPI QR (with the amount filled in) and bank details on every invoice.
- **Data in India.** Hosted in Supabase's Mumbai region. This keeps clients' personal data in the country, which supports the studio's obligations under the DPDP Act. It isn't a compliance claim by itself.
- **Pricing in INR, plus GST.** Monthly plans are under RBI's ₹15,000 limit for automatic UPI and card debits.

## The interface

The final design is the "FlowDesk Workspace" prototype of 24 October 2026, in the repo at `docs/design/flowdesk-workspace-prototype.html`; `DESIGN.md` is the working source for tokens and components. Geist and Geist Mono, a white canvas, ink pill buttons, flat colour blocks in lilac, violet, lime, sky, amber and coral.

- **Calm and friendly, not dense.** The users are designers and founders, not analysts. Big clear headings, generous spacing, one obvious next action per screen.
- **Colour carries meaning.** Lime is good, amber is waiting, coral is a problem, lilac is "you are here".
- **The demo-only parts of the design come out**: the Client/Workspace toggle on sign-in, demo account notes, "Add account".
- **The client portal is the studio's shop window.** It should make the studio look professional. On paid plans it carries the studio's logo and colours, not FlowDesk's.

## How it's built

Next.js 16 and TypeScript, Supabase (Postgres, Auth, Storage, Realtime) in Mumbai, Tailwind with shadcn/ui (Base UI, Nova), Zod, Inngest, Resend, PostHog and Sentry, on Vercel. One modular application, not microservices: one developer with Claude Code can't run a distributed system well. Details, and the order of work, are in mvp-plan §2 and §6. How the repo keeps Claude Code in context is in `docs/how-we-build.md`.

## Where this is likely to go wrong

**Too much product for one builder.** The MVP covers seven areas in a five-week target. Building everything before a single studio uses it is the most likely way this fails. The plan is ordered so each phase leaves a working product; cut from the end of a phase, never by skipping tests or security.

**"Paid" is only as true as the studio records.** Payments happen outside FlowDesk. If a payment isn't recorded, reminders go to clients who already paid. Recording a payment must be fast and obvious, and reminders easy to pause.

**Clients may not use the portal.** If clients ignore it and keep using WhatsApp, the studio is back to copying things between tools. The portal must work from a single link with no password, look good on a phone, and give the client a reason to open it.

**Task time without a pause.** Start-to-Complete includes nights and weekends unless only working hours are counted. The plan counts working hours (mvp-plan A-04, to be confirmed).

**GST mistakes are expensive.** A wrong tax field on an invoice is a real problem for the studio and its accountant. A chartered accountant reviews invoice fields, numbering, rounding and the handling of advances before real invoices go out.

**Tenant isolation.** One leaked row between studios is a company-ending event. Every table has database-level rules and tests proving one workspace can't read another's data.

**External approvals take time.** Meta Business verification for WhatsApp and Google's app verification take weeks. Start them before they're needed.

## What has to be true before this ships

- A real studio runs one full project through FlowDesk: scope signed in the portal, advance invoice paid, work approved, balance invoice paid.
- Signed in as one workspace, no query returns another workspace's rows. Shown by automated tests on every table, not asserted.
- Every table has row-level security enabled. All of them, not most.
- An invoice built from a scope matches the scope's payment schedule to the paisa, including GST.
- A client whose studio's subscription has lapsed can still open the portal, sign and see invoices.
- Export gives the studio its clients, projects, documents and payments in files it can open elsewhere.
- Every limit in the pricing document is enforced by the entitlement check, and none of them blocks a client.

## Open questions

| Question | Where it's tracked |
|---|---|
| Does task time count working hours only? | mvp-plan A-04 (blocking for U19) |
| CA review of invoice fields and the handling of advances | mvp-plan A-13 (blocking for beta) |
| Approve the plans and prices | pricing-and-entitlements.md §9 |
| Build time adjustment requests ("ask your admin to change the time")? | mvp-plan A-12 |
| What are Issues? | mvp-plan A-06 |

Answered and recorded elsewhere: spreadsheet import is in the complete MVP (A-11); Flo, Forms and Portfolio are post-MVP; Leads are in; a finished milestone prompts its invoice and never sends it automatically.

## Where decisions are recorded

| Area | Where |
|---|---|
| Scope, assumptions, build order | `docs/implementation/mvp-plan.md` §1.7 |
| Target market, workspace types, sign-up | `docs/product/pages/01-signup-and-workspace-setup.md` (SU-D-01…06) |
| Roles, invites, URLs, sessions | `docs/product/pages/02-sign-in-and-invites.md` (SI-D-01…06) |
| Plans, limits, gates, add-ons | `docs/product/pricing-and-entitlements.md` |
| Architecture decisions | `docs/decisions/` |
| How the repo is set up for Claude Code | `docs/how-we-build.md` |
