# PG-01 — Sign-up and workspace setup

| | |
|---|---|
| **Status** | Decisions applied; routes and names updated to match the repo |
| **Module** | Identity & Workspaces |
| **Design** | Not in the Oct 24 design. New screens, built from the existing sign-in layout and tokens |
| **Depends on** | Supabase Auth, custom email sending (Resend), Terms of Service and Privacy Policy pages |
| **Related** | PG-02 Sign-in and invite acceptance · mvp-plan U06, U07 · Dashboard first-run (mvp-plan U09) |
| **Last updated** | 2026-11-29 |

## 1. Purpose

Let a new customer create their account and their workspace in under a minute, with the bare minimum of input. The workspace created here is the tenant: every client, scope, invoice and task later belongs to it.

## 2. Who uses this page

| Actor | Can use sign-up? | How they join instead |
|---|---|---|
| Business owner (studio, agency, SMB) | Yes | — |
| Freelancer | Yes | — |
| Team member | No | Invite link from a business workspace (PG-02) |
| Client | No | Invite link from the client portal (PG-02) |

A person who is already a client or team member somewhere can still create their own workspace with the same account. Their memberships coexist, and the workspace switcher (PG-02) moves between them.

## 3. Entry points

- "Get started" on the marketing site → `/auth/sign-up`
- "New to FlowDesk? Create a workspace" link on the sign-in page (`/auth/login`) → `/auth/sign-up`
- A signed-in user who has no workspace and no memberships is sent to workspace setup (`/onboarding`) on every sign-in until they finish.

## 4. Sign-in methods

| Method | MVP | Reason |
|---|---|---|
| Google | **Yes** | Most Indian SMBs and freelancers run on Gmail or Google Workspace |
| Email + password | **Yes** | For people who don't want to sign in with Google. Email confirmation required before workspace setup |
| Email sign-in link (passwordless) | **Yes** | Needed anyway for invites. Also the easiest option for people who forget passwords |
| Microsoft | On demand (SU-D-03) | Add if beta customers on Microsoft 365 ask for it. Low effort in Supabase |
| Apple | With the native app | Expected on iOS when other social sign-ins are offered |
| GitHub | Not planned | Developers aren't the target audience |
| Phone OTP | Not planned | Decided: excluded for now |

**Account linking rule:** One email = one FlowDesk account. Supabase links a Google sign-in to an existing account with the same verified email automatically. Unverified emails are never linked, which prevents account takeover. This is why email confirmation is mandatory for password sign-ups.

## 5. Flow

```
/auth/sign-up
  ├─ Continue with Google ──────────────────────────────────────────┐
  ├─ Email + password → /auth/check-email → link or 6-digit code ───┤
  └─ Email me a sign-in link → /auth/check-email → link ────────────┤
                                                                     ▼
                                                    /onboarding: set up your workspace
                                                                     │  (one screen)
                                                                     ▼
                                                    Dashboard (first-run state, mvp-plan U09)
```

### Step 1 — Create account (`/auth/sign-up`)

- Fields: method buttons; email; password (only for the password method).
- Consent line under the buttons: "By continuing, you agree to the Terms of Service and Privacy Policy", with links. No checkbox.
- Link to sign in for existing users.

### Step 2 — Confirm email (password and email-link methods only)

- `/auth/check-email` shows the address, a "Resend" button (60-second cooldown) and "Use a different email".
- The user confirms either by clicking the link in the email or by entering the 6-digit code at `/auth/verify`.
- Google sign-ups skip this step: Google has already verified the email.

### Step 3 — Set up your workspace (`/onboarding`)

One screen, three required inputs and one optional:

| Field | Rules | Default |
|---|---|---|
| Your name | Required, 1–80 characters, trimmed | Prefilled from Google if available |
| Workspace type | Required: **Business** or **Freelancer** | None. The user must choose |
| Workspace name | Required, 2–60 characters, trimmed | Freelancer: the user's name. Business: empty |
| Team size | Optional, **Business only**, one tap: 2–5 · 6–10 · 11–20 · 21–50 · 50+ | None. Hidden for Freelancer. Used for segmentation analytics only; it does not limit seats |

Type descriptions (from the design copy):
- **Business** — For studios and teams. The admin assigns work and approves it before the client sees it as done.
- **Freelancer** — Just you, one seat. No team and no approval step: what you finish shows as done to your client right away.

Note under the choice: "Freelancers can switch to Business later." Conversion is one way, from Freelancer to Business, and lives in Settings (mvp-plan U12), not here.

Primary button: **Create workspace**. On success → dashboard first-run.

**Not asked here (deferred to the dashboard setup checklist or first use):** GST number, business address, logo, UPI or bank details, invoice numbering, brand colours. Time zone and currency are set silently (see assumptions) and editable in Settings.

## 6. Business rules

| ID | Rule |
|---|---|
| SU-BR-01 | Only workspace owners can sign up. There is no self-sign-up as a client or team member |
| SU-BR-02 | One email address maps to one account. Duplicate sign-ups route to sign-in |
| SU-BR-03 | A password account must confirm its email (link or code) before it can create a workspace |
| SU-BR-04 | Creating a workspace also makes the creator its **Owner**. Both are created together or not at all |
| SU-BR-05 | The Owner role is assigned only by the server during creation, never from client input |
| SU-BR-06 | Workspace type is `business` or `freelancer`. Freelancer → Business is allowed later; Business → Freelancer is not |
| SU-BR-07 | An account with no workspace and no memberships always resumes at `/onboarding` after sign-in |
| SU-BR-08 | MVP: one owned workspace per account (SU-D-02) |

## 7. Data created

Names follow the existing migration (`supabase/migrations/20261125182346_identity_and_workspaces.sql`). The full model is in mvp-plan U06.

- **`profiles`** — linked to the Supabase auth user: full name, avatar URL, created at. The email stays in Supabase Auth.
- **`workspaces`** — exists today: id, name, `kind` (`business`/`freelancer`), created by, created at. mvp-plan U06 adds the handle, team size band (optional, Business only), default currency and time zone.
- **`workspace_members`** — workspace, user, role = `owner`, created at.

Creation runs as a single trusted server operation (`create_workspace`), not as direct inserts from the browser. That way the database security rules never have to allow a user to grant themselves a role.

## 8. States and errors

| Situation | Behaviour |
|---|---|
| Email already registered | Neutral message: "If this email is new, we've sent a confirmation link. Already have an account? Sign in." The page never confirms whether an account exists |
| Confirmation link or code expired or already used | "This link has expired." (or "This code has expired.") Button to send a new one |
| Wrong code | "That code isn't right. Check the email and try again." Limited attempts, then a new code is needed |
| Resend clicked repeatedly | Disabled during the 60-second cooldown. Server-side rate limit as well |
| Google sign-in cancelled or failed | Return to `/auth/sign-up` with "Google sign-in didn't complete. Try again or use email." |
| Weak password | Inline message stating the rule. Minimum 8 characters, plus leaked-password protection |
| Workspace creation fails | "We couldn't create your workspace. Nothing was saved — try again." Inputs kept. Error logged to Sentry with a request ID |
| Network lost mid-submit | Same as above. A retry must not create a duplicate workspace (idempotent create) |
| Signed-in user with a workspace opens `/auth/sign-up` | Redirect to their dashboard |

## 9. Security and privacy

- All auth emails go through a custom sender (Resend). Supabase's built-in email service is limited to a handful of emails per hour and often lands in spam, so it is unusable for real sign-ups.
- Account enumeration protection: identical responses whether or not the email exists.
- Rate limits on sign-up, sign-in link, code and resend requests. Cloudflare Turnstile on sign-up and sign-in-link requests.
- Analytics events carry IDs only: no name, email or workspace name.

## 10. Analytics events

| Event | Properties | Sent from |
|---|---|---|
| `signup_started` | method | Client |
| `account_created` | method | Server |
| `workspace_created` | workspace type, team size band (if given) | Server |

## 11. Acceptance criteria

| ID | Criterion |
|---|---|
| SU-AC-01 | A new user can sign up with Google and reach workspace setup without an email confirmation step |
| SU-AC-02 | A new user signing up with email and password cannot reach workspace setup until they confirm with the emailed link or code |
| SU-AC-03 | A new user can sign up with an email sign-in link and reach workspace setup |
| SU-AC-04 | Workspace setup cannot be submitted without a name, a type and a valid workspace name |
| SU-AC-05 | After setup, exactly one workspace and one Owner membership exist for that user, and they land on the dashboard |
| SU-AC-06 | Submitting setup twice (double-click or retry) creates only one workspace |
| SU-AC-07 | A user who closes the browser after confirming their email but before setup is returned to setup on next sign-in |
| SU-AC-08 | Signing up with an email that already exists shows the neutral message and sends no second account email |
| SU-AC-09 | Signing in with Google using the email of an existing confirmed password account opens the same account, not a new one |
| SU-AC-10 | A user cannot set their own role, or another workspace's ID, by altering the request |
| SU-AC-11 | The team-size choice appears only when Business is selected, can be skipped, and is saved when given |

## 12. Tests required

- **Unit:** validation for setup fields; workspace-type rules.
- **Database:** workspace + owner membership are created atomically; the create operation is idempotent; a user cannot insert a membership for themselves directly (`tests/rls`, against DEV).
- **End-to-end (Playwright):** email + password sign-up with the code from Supabase's admin `generateLink` (mvp-plan §5.5), through to the dashboard; the link path; resume at setup after an abandoned session. Google sign-up is checked manually.

## 13. Design work

- Screens built: Create account, Check your email, Verify code, Set up your workspace, Error. They reuse the sign-in layout (pattern panel left, card right), the segmented control for workspace type, and existing button and input styles.
- Still to check against this spec: Link expired / code expired states, and the team-size row (SU-AC-11).

## 14. Assumptions

| ID | Assumption |
|---|---|
| SU-AS-01 | Time zone comes silently from the browser. Currency is INR (SU-D-01). Time zone is editable in Settings |
| SU-AS-02 | The Terms of Service and Privacy Policy exist before public sign-up opens |

## 15. Decisions

| ID | Decision | Date |
|---|---|---|
| SU-D-01 | India-first launch: INR currency and GST-ready invoices by default | 2026-10-26 |
| SU-D-02 | One owned workspace per account in the MVP. "Create another workspace" comes later. The switcher is still needed for client and member memberships | 2026-10-26 |
| SU-D-03 | Microsoft sign-in is added on demand, not at launch | 2026-10-26 |
| SU-D-04 | Target market: creative and digital service businesses (design, branding, web, content, marketing studios) and freelancers in those fields | 2026-10-26 |
| SU-D-05 | Two workspace types only (Freelancer, Business). Team size is a seat count, not a type | 2026-10-26 |
| SU-D-06 | Optional team-size question for Business workspaces at setup | 2026-10-26 |

SU-D-04 and SU-D-05 are product-wide decisions, also recorded in `project-doc.md`.

## 16. Open questions

None for this page.
