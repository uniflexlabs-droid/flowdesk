# FlowDesk — Pricing strategy and feature gates

| | |
|---|---|
| **Status** | Draft — prices not yet approved (§9). The plan values are seed data for mvp-plan U10 |
| **Scope** | MVP pricing for India (INR), plus the entitlement design that lets prices, limits and add-ons change later without code rewrites |
| **Depends on** | Stack decisions (Supabase, Vercel, Resend, Sentry, Inngest, PostHog, Claude API, Razorpay), SU-D-04 (target market), SU-D-05 (two workspace types), SI-D-01 (roles) |
| **Built in** | mvp-plan U10 (entitlements), U46 (collecting payment) |
| **Last updated** | 2026-11-29 |
| **Exchange rate used** | US$1 = ₹94.93 (mid-market, 26 Oct 2026) |

All prices in this document exclude GST unless stated. Indian customers pay 18% GST on top. Business customers can usually claim it back as input credit, which is why B2B SaaS in India is priced "+ GST".

---

## 1. Principles

1. **Charge for team value, not for clients.** Clients never count as seats and never pay. Charging studios per client would punish them for growing.
2. **Never block the studio's clients.** A client can always open their portal, sign a scope and see what they owe, even if the studio is over a limit or its subscription has lapsed. Gates apply to the studio's own work, never to its clients.
3. **Meter only what costs money.** Storage, WhatsApp messages and AI are the only costs that grow with usage, so they are the only things with monthly allowances and top-ups. Everything else is either included or gated by plan.
4. **Gates by feature key, never by plan name.** Code asks "can this workspace use `approvals`?", never "is this the Studio plan?". Prices and plans can then change in the database without changing code (§7).
5. **Never hold data hostage.** Downgrades and lapses make over-limit data read-only. Nothing is deleted, and export is always available.

## 2. What FlowDesk pays to run

### 2.1 Fixed platform costs (per month)

| Service | Launch (up to ~500 workspaces) | Growth (~2,000 workspaces) | Notes |
|---|---|---|---|
| Supabase (Mumbai) | $40 | $85 | Pro $25 incl. $10 compute credit; Small compute at launch, Medium at growth; plus a staging project |
| Vercel | $20 | ~$50 | Pro platform fee with $20 usage credit; usage above that at growth |
| Resend (email) | $20 | $35 | 50,000 emails included at launch, 100,000 at growth |
| Sentry (errors) | $26 | $26 | Team plan |
| Inngest (background jobs) | $0 | $99 | Free tier is 50,000 executions/month and **pauses** at the limit, so upgrade before reaching it |
| PostHog (analytics) | $0 | $0 | Free tier: 1M events, 5,000 session recordings |
| **Total** | **$106 ≈ ₹10,060** | **≈ $295 ≈ ₹28,000** | |

### 2.2 Costs that grow with usage

| Resource | Unit cost | Where it comes from |
|---|---|---|
| File storage | ₹2.02 per GB per month | Supabase storage beyond the 100 GB included |
| File downloads (egress) | ₹8.54 per GB | Supabase egress beyond the 250 GB included. Assumed 30% of stored files downloaded each month |
| Email | ₹0.085 per email | Resend, beyond included volume |
| WhatsApp message | ₹0.171 per message | Meta's India utility rate of ₹0.145 plus 18% GST. From 1 Oct 2026 every utility message is charged, even inside the 24-hour window |
| AI action, light (Claude Haiku 5.5) | ₹0.08 | Assumes ~4,000 input + 800 output tokens |
| AI action, heavy (Claude Sonnet 5.5) | ₹1.52 | Same token assumption |
| Collecting the subscription | 3.53% of the price | Razorpay 2% platform fee + ~0.99% subscription fee, with 18% GST on the fee |

**AI credits.** To keep AI costs predictable, AI use is counted in credits: **1 credit = 1 light action, 10 credits = 1 heavy action.** Worst case, a credit costs FlowDesk ₹0.15.

### 2.3 Break-even

At launch, the fixed costs of about ₹10,060 a month are covered by **about 8 Studio customers**, even if every one of them uses its full allowances.

## 3. Plans

Four plans. Two workspace types (SU-D-05) map onto them: Free works for both, Solo is for Freelancer workspaces, and Studio and Agency are for Business workspaces.

| | **Free** | **Solo** | **Studio** | **Agency** |
|---|---|---|---|---|
| For | Trying FlowDesk with first clients | One freelancer running their business | Studios of 2–10 | Agencies of 11–50 |
| Workspace type | Freelancer or Business | Freelancer | Business | Business |
| **Monthly price** | ₹0 | **₹499** | **₹1,999** | **₹5,999** |
| **Annual price (per month)** | — | **₹399** (₹4,788/yr) | **₹1,599** (₹19,188/yr) | **₹4,799** (₹57,588/yr) |
| Seats included | 1 | 1 | 5 | 15 |
| Extra seats | — | — (switch to Studio) | ₹299 each, up to 10 seats total | ₹249 each, no cap |
| Active clients | 2 | Unlimited | Unlimited | Unlimited |
| Storage | 1 GB | 10 GB | 50 GB | 150 GB |
| AI credits / month *(post-MVP)* | 20 | 200 | 1,000 | 2,000 |
| WhatsApp messages / month *(post-MVP)* | — | 100 | 500 | 1,500 |

Annual billing is 20% off monthly.

### 3.1 Why these prices

| Competitor | Comparable plan | Price (per month) |
|---|---|---|
| Refrens (India) | Lite (2 users) → Enterprise | ₹742 → ₹3,742, billed annually; extra user ₹1,500/year |
| Zoho Projects (India) | Premium → Ultimate | ₹280 → ₹980 **per user**, annual |
| Moxie | Starter (1) → Teams (up to 5) | $10 → $32 annual ≈ ₹950 → ₹3,040 |
| Bonsai | Essentials → Elite | $19 → $49 **per user** annual ≈ ₹1,800 → ₹4,650 per user |
| Plutio | Core → Max | $15.83 → $165.83 annual ≈ ₹1,500 → ₹15,700 |

Clienter (clienter.co.in), the closest Indian competitor, isn't in this table yet: its prices should be checked and added before the plans are approved.

- **Solo at ₹499** is below every global freelancer tool and below Refrens Lite. Indian freelancers are price-sensitive, and the upgrade from Free has to feel easy.
- **Studio at ₹1,999 for 5 seats** works out to ₹400 a seat, inside Zoho's per-user range and far below Bonsai. It includes the client portal, scopes and approvals, which Zoho Projects lacks.
- **Agency at ₹5,999 for 15 seats** is ₹400 a seat, the same per-seat price as Studio. Agencies pay more because they get more seats and Agency-only features, not because their seats cost more.

**The seat cap on Studio is deliberate.** A full Studio of 10 seats costs ₹3,494. At 11 people, the studio moves to Agency and gets the features it will need by then.

### 3.2 Margins (from the cost model)

| Plan | Cost per workspace if **every allowance is fully used** | Margin, monthly | Margin, annual | Margin at **typical use** (40% of allowances) |
|---|---|---|---|---|
| Free | ₹16 + ₹34 share of fixed costs | — | — | — |
| Solo | ₹153 | 66% | 58% | ~80–83% |
| Studio | ₹629 | 65% | 57% | ~84–87% |
| Agency | ₹1,709 | 68% | 61% | ~86–88% |

The worst-case column is deliberately pessimistic: every email at the overage rate, every AI credit as a heavy action, every allowance used to the limit. In the MVP, with AI and WhatsApp not yet live, real costs are lower still.

## 4. Feature gates

✓ = included · — = not available · numbers = limits. *Post-MVP* rows are reserved feature keys (switched off) until the feature ships; see mvp-plan §8.

**Never gated, on any plan, including after a lapse:** clients viewing their portal, signing scopes and contracts, approving work and seeing invoices; data export; signing in.

| Area | Feature | Free | Solo | Studio | Agency | Feature key |
|---|---|---|---|---|---|---|
| **Clients** | Clients & contacts | 2 active | ✓ | ✓ | ✓ | `clients.active_limit` |
| | Client portal | ✓ | ✓ | ✓ | ✓ | `portal` |
| | Portal & documents without "Made with FlowDesk" | — | ✓ | ✓ | ✓ | `branding.remove` |
| | Portal in the studio's logo and colours | — | ✓ | ✓ | ✓ | `branding.portal` |
| **Sales** | Service catalog, quotations | ✓ | ✓ | ✓ | ✓ | `catalog`, `quotes` |
| | Price cards | ✓ | ✓ | ✓ | ✓ | `price_cards` |
| | Contracts and scopes of work with e-signature | ✓ | ✓ | ✓ | ✓ | `scopes` |
| | Leads | — | ✓ | ✓ | ✓ | `leads` |
| **Money** | GST invoices, retainer (advance) invoices, credit notes, payments ledger, expenses, UPI QR & bank details | ✓ | ✓ | ✓ | ✓ | `invoices` |
| | Automatic payment reminders | — | ✓ | ✓ | ✓ | `invoices.reminders` |
| | Recurring retainer invoices | — | ✓ | ✓ | ✓ | `invoices.recurring` |
| | Razorpay payment link on invoices *(post-MVP)* | — | ✓ | ✓ | ✓ | `integrations.razorpay` |
| | Tally export *(post-MVP)* | — | — | ✓ | ✓ | `integrations.tally` |
| **Work** | Projects, milestones, tasks, task timer | ✓ | ✓ | ✓ | ✓ | `tasks` |
| | Calendar view | ✓ | ✓ | ✓ | ✓ | `calendar` |
| | Project messages with clients | ✓ | ✓ | ✓ | ✓ | `chat` |
| | Docs hub and files | ✓ | ✓ | ✓ | ✓ | `docs` |
| | Forms, Portfolio, Google Meet links *(post-MVP)* | | | | | `forms.limit`, `portfolio`, `integrations.google` |
| **Team** | Invite team members | — | — | ✓ | ✓ | `seats.included` |
| | Admin role | — | — | ✓ | ✓ | `roles.admin` |
| | Approval step before clients see work | — | — | ✓ | ✓ | `approvals` |
| | Activity / audit log viewer | — | — | — | ✓ | `audit_log` |
| | **Custom fields** | — | — | — | ✓ | `custom_fields.limit` |
| | Team chat, Slack notifications *(post-MVP)* | — | — | ✓ | ✓ | `chat.team`, `integrations.slack` |
| | Workload view across people and projects *(post-MVP)* | — | — | — | ✓ | `workload` |
| **AI & alerts** | Flo AI assistant *(post-MVP)* | 20 credits | 200 | 1,000 | 2,000 | `ai.credits` |
| | Email notifications | ✓ | ✓ | ✓ | ✓ | `notify.email` |
| | WhatsApp notifications *(post-MVP)* | — | 100 | 500 | 1,500 | `notify.whatsapp` |
| **Files** | Storage | 1 GB | 10 GB | 50 GB | 150 GB | `storage.gb` |
| **Support** | Help centre & email | ✓ | ✓ | ✓ | ✓ | — |
| | Priority support | — | — | — | ✓ | `support.priority` |

Also reserved and switched off: `marketplace`, `marketplace.fee_rate`, `deals` (mvp-plan §2.19).

### 4.1 What "active client" means

A client is **active** if they have an open project, an unsigned scope or an unpaid invoice. Archived clients don't count. This keeps the Free limit about current work, not history.

## 5. Add-ons

| Add-on | Price | FlowDesk's cost | Margin | Plans |
|---|---|---|---|---|
| Extra seat | ₹299/mo (Studio), ₹249/mo (Agency) | ~₹26 | ~88% | Studio, Agency |
| +50 GB storage | ₹499/mo | ~₹229 | ~51% | Solo, Studio, Agency |
| +1,000 AI credits *(post-MVP)* | ₹349, one-time, expire after 12 months | ~₹152 | ~53% | All paid |
| +1,000 WhatsApp messages *(post-MVP)* | ₹399, one-time, expire after 12 months | ~₹171 | ~54% | All paid |

**Post-MVP add-ons, priced from known costs:**
- **AI notetaker:** ₹1,499 for 10 meeting-hours. The bot plus transcription costs about ₹62 an hour; with minutes, about ₹66. Margin about 52%.
- **Custom portal domain** (e.g. `clients.meraki.studio`): Agency add-on.
- **Marketplace and storefront:** a commission per sale, designed once the money flow is decided.

## 6. How customers start and pay

### 6.1 Trial and Free

- Every new workspace gets a **14-day trial** of the paid plan for its type (Solo for Freelancer, Studio for Business). **No card needed.**
- After the trial, the workspace drops to **Free** unless it subscribes. All data stays; anything over Free's limits becomes read-only (§6.3).

### 6.2 Collecting payment (Razorpay)

| Billing | How | Why |
|---|---|---|
| Monthly | Razorpay Subscriptions with UPI AutoPay or card mandate | Every monthly price, including GST, stays under ₹15,000, the RBI limit for automatic debits without an extra OTP. Even Agency at ₹7,079 incl. GST qualifies |
| Annual | One-time payment each year, with renewal reminders 15, 7 and 1 days before | Annual Studio (₹22,642 incl. GST) and Agency (₹67,954 incl. GST) exceed ₹15,000, so an automatic renewal would need the customer to authenticate anyway |

Banks must notify customers 24 hours before each automatic debit, and customers can pause or cancel mandates at any time. FlowDesk must handle a cancelled mandate like a failed payment (§6.3).

### 6.3 Lapses, downgrades and limits

| Situation | What happens |
|---|---|
| Payment fails | 7-day grace period with in-app and email notices. Nothing changes for the studio or its clients |
| Grace period ends | Workspace moves to Free. Over-limit items become read-only |
| Downgrade by choice | Takes effect at the end of the paid period. Same read-only rule |
| Seats over the limit | Owner chooses who keeps access. Others can't sign in to that workspace until seats are added. Their work is kept |
| Storage over the limit | No new uploads. Existing files can still be viewed and downloaded |
| AI credits or WhatsApp used up | Those features pause until next month or a top-up. Email notifications continue |
| Custom fields after downgrade | Values stay and become read-only |
| Usage warnings | In-app notice at 80% and 100% of every limit |

### 6.4 Launch offer

1. **Private beta:** beta workspaces get Studio or Solo free until paid launch, assigned by hand (mvp-plan U10, EN-04).
2. **Paid launch:** beta workspaces and the first 100 paying workspaces become **founding members**: 30% off for the first year, and their price is locked for as long as they stay subscribed.

## 7. Entitlements: building it so prices can change

The entitlement system is part of the core MVP (U10). Collecting money is added before paid launch (U46).

### 7.1 Data model

| Concept | Holds |
|---|---|
| **Feature catalogue** | Every feature key from §4, with its type: on/off, or a numeric limit |
| **Plan version** | A plan's prices (monthly, annual) and its value for each feature key. Never edited once customers are on it; a price change creates a new version |
| **Subscription** | Workspace → plan version, status (trialing, active, past due, lapsed, free), billing period, founding-member flag |
| **Add-on** | Extra seats, storage packs and credit packs bought by a workspace, with expiry |
| **Usage counter** | Per workspace per period: AI credits used, WhatsApp messages sent. Seats, active clients, storage and custom fields are counted live |
| **Override** | A per-workspace exception (e.g. extra storage given by support), with a reason and an expiry |

### 7.2 Rules for the code

| ID | Rule |
|---|---|
| PR-BR-01 | One server-side function answers every entitlement question: "is `approvals` on for this workspace?" and "how much `storage.gb` is left?" The UI asks the same function, so screens and server never disagree |
| PR-BR-02 | Effective entitlement = plan version + add-ons + overrides. Calculated in one place only |
| PR-BR-03 | Code never checks a plan's name or price |
| PR-BR-04 | Metered actions (AI, WhatsApp) reserve their usage before running, and release it if the action fails. Two simultaneous requests can never both use the last credit |
| PR-BR-05 | Client-facing actions (portal, signing, approving) never call a gate |
| PR-BR-06 | Existing customers stay on their plan version until they change plan. New prices apply to new subscriptions only. A new feature can be switched on for existing plan versions; a price change always creates a new version |

### 7.3 Phasing

| When | What |
|---|---|
| Core MVP (U10) | Feature catalogue, plan versions, entitlement function, usage counting, limit warnings, trial, lapse to Free. Plans assigned by hand during beta |
| Before paid launch (U46) | Razorpay Subscriptions, checkout, FlowDesk's own GST invoices, grace and lapse handling, add-on purchases |
| Later | USD pricing for other countries (separately set, not converted), notetaker add-on, marketplace commission, custom domains |

## 8. Risks

| Risk | Mitigation |
|---|---|
| Heavy file users on fixed storage | Storage packs; egress assumption watched in Supabase usage reports monthly |
| Meta raises WhatsApp prices again | WhatsApp is an allowance, not unlimited; pack prices can change on a new plan version |
| Google scopes needing a paid security assessment | Use only non-restricted Google scopes when Google integrations arrive (post-MVP) |
| GST registration and invoicing for FlowDesk itself | FlowDesk must issue GST-compliant invoices to business customers. Confirm registration requirements for the sole proprietorship with a CA before paid launch |
| Price too low or too high for Indian agencies | Founding-member data from beta; plan versions allow repricing without code changes |

## 9. Decisions needed

| ID | Question | Recommendation |
|---|---|---|
| PR-Q-1 | Approve the four plans and price points (₹0 / ₹499 / ₹1,999 / ₹5,999 monthly; 20% off annual)? | Yes, after adding Clienter's prices to §3.1 |
| PR-Q-2 | Keep a permanent Free plan (2 active clients), or trial only? | Keep Free. It's the cheapest acquisition channel and the client limit creates a natural upgrade moment |
| PR-Q-3 | Founding-member offer: 30% off the first year plus a price lock while subscribed? | Yes |
| PR-Q-4 | Studio capped at 10 seats, forcing Agency from 11 people? | Yes |

## Sources

Checked on 2026-10-26.

- [Supabase pricing](https://supabase.com/pricing.md)
- [Vercel Pro plan](https://vercel.com/docs/plans/pro-plan)
- [Resend pricing](https://www.resend.com/pricing.md)
- [Sentry pricing explained (Bugsink)](https://www.bugsink.com/blog/sentry-pricing-explained/)
- [Inngest pricing](https://inngest.com/pricing)
- [PostHog pricing](https://posthog.com/pricing)
- [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [Razorpay pricing explained](https://razorpay.com/blog/razorpay-payment-gateway-pricing-explained/)
- [WhatsApp pricing update, October 2026 (AiSensy)](https://m.aisensy.com/blog/whatsapp-pricing-update-october-2026/)
- [RBI e-mandate rules, April 2026 (Business Today)](https://www.businesstoday.in/amp/personal-finance/banking/story/now-control-your-auto-debit-payments-rbis-new-rules-explained-526860-2026-04-22)
- [Recall.ai pricing](https://www.recall.ai/pricing)
- [Refrens pricing](https://www.refrens.com/refrens-premium)
- [Zoho Projects pricing in India (ITforSME)](https://itforsme.in/pricing/zoho-projects-india)
- [Bonsai pricing (Assembly, Jan 2026)](https://assembly.com/blog/hello-bonsai-pricing)
- [Moxie pricing (Taskip, Aug 2026)](https://taskip.net/moxie-pricing/)
- [Plutio pricing](https://plutio.com/pricing)
- [USD to INR rate (Pluang)](https://pluang.com/en/tools/currency-converter/usd-inr)
