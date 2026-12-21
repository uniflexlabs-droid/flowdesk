# U12c — Settings › Payments, Documents and Client portal

**Goal:** an Owner or Admin sets how clients pay them (UPI and bank details, and which of them appear on invoices), the defaults every quotation, scope and invoice starts from (number prefixes with a preview of the next number, payment terms, payment schedule, terms, invoice footer, reminders), and what a new client's portal shows. Each section saves and reloads, and "Add payment details" joins the setup checklist. Third of four prompts: U12a and U12b built Workspace and Business and tax; U12d adds Account and the danger zone.

**Read first:**
- mvp-plan unit U12 (Scope: Payments, Documents, Client portal defaults; ST-01, ST-03; U12-AC-03, U12-AC-04) and its *As built* notes; §3.7 (numbering series); U22 (`next_document_number`, DE-02); U26 (`scope_schedule_items` triggers); U28 (SN-02 `PaymentDetails`, U28-AC-03); U33; U13 (per-client portal settings); U36 (MS-01).
- Pricing §3 (`invoices.reminders`, PR-BR-05: client-facing settings are never gated).
- `docs/specs/U12a-workspace-business-data.md` and `docs/specs/U12b-workspace-business-screens.md` (*As built*: `SectionCard`, `applyServerErrors`, the actions' access check in `settings/_lib/`, `UnsavedChangesGuard`, `FormField`, the brand colour gate).
- `STATE.md` Q-10 (answered below) and the 2026-12-21 CI note on migrations.
- `DESIGN.md` (§2, §4, §6) and the prototype's settings CSS (`.setc`, `.setf`, `.fset`).
- `lib/validators.ts` (`isValidUpi`, `normalizeUpi`, `isValidIfsc`), `lib/dates.ts` (`financialYearOf`, `todayIn`).

**Starting point:**
- `workspace_settings` holds business, tax, branding and working hours; staff read it, Owner and Admin update granted columns. Its migration says U12c adds payment and document columns in its own migration.
- The Settings layout, section nav (`domain/sections.ts`) and the Workspace and Business pages exist. `SETUP_ITEMS["payment-details"]` points to `/settings/payments`, `available: false`.
- No `document_sequences` yet (U22).

**Decision (Q-10, founder, 2026-12-21):** bank and UPI details go in a separate `workspace_payment_details` table that only the Owner and Admins can read or change. Members never see them. Clients see them later on invoices through U28's trusted read, not through this table's policies.

**Build:**
- **Migration `u12_payments_documents`** (one migration; `new-migration` skill):
  - **`workspace_payment_details`**: `workspace_id` primary key (cascade), `upi_id`, `upi_payee_name`, `bank_account_name`, `bank_account_number` (9–18 digits), `bank_ifsc` (IFSC format), `bank_name`, `bank_branch`, `show_upi_on_invoices` and `show_bank_on_invoices` (default true), timestamps. Checks: UPI ID format; payee name with the UPI ID; bank fields all set or all empty. Made by a trigger on `workspaces` like `workspace_settings`, existing workspaces backfilled. RLS on, deny by default: select and update for `private.is_manager(workspace_id)` only; column-level update grants; no insert or delete. An after-update trigger writes an audit entry (`payment_details_updated`) listing which fields changed, never their values.
  - **`workspace_settings` new columns** (staff read; update granted to authenticated, RLS as now):
    - Prefixes `invoice_prefix` `INV`, `retainer_prefix` `RET`, `credit_note_prefix` `CN`, `receipt_prefix` `RCT`, `quotation_prefix` `QT`, `scope_prefix` `SOW`, `contract_prefix` `CTR`: 1–5 characters, A–Z and 0–9. A check keeps the seven distinct, so two series can't print the same number.
    - `payment_terms_days` (0–180, default 15).
    - `default_payment_schedule` (`jsonb`, default 50% "On signing" with trigger `on_signing`, 50% "Before final files" with trigger `manual`): 1–6 items of label (1–60) and `percent_bp`, adding up to exactly 10000. A function checks the shape.
    - `default_terms` (text, up to 5,000) and `invoice_footer` (text, up to 300).
    - `payment_reminders_enabled` (default true).
    - `portal_show_invoices`, `portal_show_progress`, `portal_allow_messages` (default true).
  - §5.3 tests in `tests/rls/workspace-payment-details.test.ts` (Owner and Admin read and update; Member, client, other workspace and anon see and change nothing; no insert or delete; the trigger makes the row; audit written without values) and new cases in `workspace-settings.test.ts` (column checks, distinct prefixes, schedule shape, Member can't update).
  - `pnpm db:types`.
- **Domain** (`modules/settings/domain/`):
  - `payments.ts`: `maskAccountNumber` ("•••• 4321"), `paymentDetailsComplete` (a UPI ID, or the full bank details).
  - `documents.ts`: `DOCUMENT_SERIES` (key, label, column, default prefix, using unit), `formatDocumentNumber(prefix, fy.short, n)` → `INV/26-27/0001`, `nextNumberPreview(prefix, today, tz)` (number 1 of the current financial year in the workspace's time zone until U22 has sequences), prefix rules, schedule rules (sum is 100%, 1–6 items), `SCHEDULE_TRIGGERS` (`on_signing` "On signing", `manual` "When you raise it").
- **Schemas** (`schemas.ts`): `paymentDetailsSchema` (UPI ID normalised to lower case; account number entered twice and matching; IFSC upper-cased), `documentDefaultsSchema`, `portalDefaultsSchema`.
- **Use cases** (`application/`, exported from `server.ts`), each checking Owner or Admin and firing `settings_updated` with its section:
  - `loadPaymentDetails`: the row with the account number masked on the server, so the full number never goes to the browser.
  - `updatePaymentDetails`: the account number is optional when one is saved already (blank keeps it).
  - `updateDocumentDefaults`: turning reminders on needs `invoices.reminders` (rule 9, `can` by feature key); turning them off never does.
  - `updatePortalDefaults`: never gated (PR-BR-05).
  - `paymentDetailsDone` for the checklist.
  - `loadSettings` returns the new columns.
- **Pages** (Owner and Admin; anyone else gets the 404, U12-AC-03), each with `PageHeader` eyebrow "Settings", a `SectionCard` form, Save disabled until dirty, "Changes saved." toast, `UnsavedChangesGuard`, and an `actions.ts` following rule 12:
  - **`/settings/payments`** "Payments", sub "How clients pay you. Shown on your invoices." Cards: **UPI** (UPI ID in mono, payee name, hint "Clients scan a QR for the amount due."); **Bank account** (holder name, account number shown masked with "Change", which reveals the number and confirm fields; IFSC in mono; bank; branch); **On invoices** (two switches: "Show UPI and QR code", "Show bank details"; a note when both are off: "Clients won't see how to pay you on invoices.").
  - **`/settings/documents`** "Documents", sub "Defaults for new quotations, scopes and invoices. Changes apply to documents you issue from now on." (ST-03). Cards: **Numbering** (one row per series: label, prefix input in mono, the next number preview in mono, updating as you type, e.g. `INV/26-27/0001`); **Payment terms** (days, hint "Invoices are due this many days after the issue date."); **Payment schedule** (rows of label, percent and trigger; add and remove; a live total that must read 100%); **Terms and conditions** (textarea); **Invoice footer** (textarea); **Payment reminders** (switch; without `invoices.reminders` it is off and disabled with `UpgradePrompt`, as the brand colour).
  - **`/settings/portal`** "Client portal", sub "What new clients see in their portal. You can change it for each client." Three switches: "Show invoices", "Show progress", "Allow messages".
- **Navigation:** `SETTINGS_SECTIONS` gains Payments, Documents and Client portal (managers; group "Workspace" order: Workspace, Business and tax, Payments, Documents, Client portal, Team, Plan). `SETUP_ITEMS["payment-details"]` → `available: true`, its done check through `paymentDetailsDone`.

**Rules to enforce:** ST-01 (pages, actions, RLS), ST-03 (copy; settings never touch issued documents, none exist yet). Rule 9 for reminders; PR-BR-05 for portal defaults.

**Hard constraints:**
- Rule 1: the new table has `workspace_id`, RLS and its policies and tests in the migration that creates it.
- Rule 2: user-scoped client only.
- Rule 3: schedule percentages in basis points.
- Rule 4: schema checks in the browser are for messages; the use cases and the database decide.
- Rules 5, 12; rules 7, 8, 11 (no new dependency).
- Don't `supabase db push` while PR #27 (U12b) is open: CI fails on a migration the open branch lacks. Merge #27 first, then branch U12c from `main`.
- UI: `DESIGN.md` tokens only; mono for UPI ID, account number, IFSC, prefixes, numbers and percentages; sentence case.

**Assumptions** (followed unless you say otherwise):
- **Terms are plain text for now.** The plan says rich text, but the editor (Tiptap, `RichTextEditor`) arrives in U16. Terms are a plain textarea kept as paragraphs; U16 or U23 moves them to rich text with a migration. No Tiptap pulled forward.
- **Prefixes only, not the whole format.** The year and the 4-digit counter are fixed (`PREFIX/YY-YY/0001`); prefixes up to 5 characters keep numbers within GST's 16 characters until number 9,999.
- **The preview shows number 1 of this financial year.** U22 builds the sequences; its tests will check that `next_document_number` gives the same string as `formatDocumentNumber`, which completes U12-AC-04.
- **The default schedule has two triggers** (on signing, when you raise it). Milestone and date triggers need a project, so they're set in the scope (U26).
- **Account number:** entered twice; once saved, only the last four digits go to the browser.
- **Reminders default on;** the reminder job (U33) also checks `invoices.reminders` when it sends, so a direct API write can't get reminders on a plan without them.
- **Portal defaults are copied to each new client** in U13; changing them doesn't change existing clients.

**Deviations from the plan:**
- Terms as plain text until U16 (above).
- U12-AC-04 is completed in U22 (above).

**Not in this prompt:**
- U12d: Account, the danger zone (U12-AC-05), Settings for Members.
- U13: per-client portal settings. U22: sequences and numbers. U28: `PaymentDetails` and the UPI QR. U33: sending reminders. Telling the Owner by email when bank details change (follow-up to suggest).

**Acceptance (this prompt):**
- U12-AC-03 end to end: a Member opening `/settings/payments`, `/settings/documents` or `/settings/portal` gets the 404; a Member can't read `workspace_payment_details` (database test).
- U12-AC-04 (this part): the preview shows `INV/26-27/0001` for today and follows a changed prefix; the format unit test covers the 31 March / 1 April boundary in Asia/Kolkata.

**Tests to write and run:**
- **Unit:** `documents.test.ts` (format, financial-year boundary, prefix rules, schedule sum), `payments.test.ts` (mask, complete), schema tests (UPI, IFSC, account number match, distinct prefixes), the checklist's `payment-details` check, the section list.
- **Component:** payments form (masked number and Change, both switches off note), documents form (preview updates, schedule total, reminders locked without the feature), portal form.
- **Database:** as listed under the migration.
- **Integration** (`settings.int.test.ts`): each use case saves; the Member is refused; reminders on without the feature is refused; `loadPaymentDetails` never returns the full number.
- **End-to-end** (`tests/e2e/settings/settings.spec.ts`): each new section saves and reloads; "Add payment details" goes from open to done; schedule not at 100% is refused; reminders locked on a plan without them; U12-AC-03 for the three pages; axe on all three; 360 px.

**Size:** about 20 source files (migration, 2 domain, 3 schemas changes, 5 use cases, 1 data, 3 forms plus the schedule editor, 3 pages, 3 actions files, sections and checklist changes), plus tests. If it grows past that, Client portal moves to U12d and I'll say so.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/settings tests/e2e/dashboard
plus a runtime check of the three pages with `pnpm dev` as Owner, Admin and Member.

**Report back:** files changed · migrations added · test results (passed / failed / not run) · deviations from the plan · follow-ups.

---

**Approved 2026-12-21 (founder, "go").**

**As built (2026-12-21):**
- **As drafted:** migration `u12_payments_documents` (applied to DEV after PR #27 merged), `workspace_payment_details` (Owner and Admin only, audited by field name), the document and portal columns on `workspace_settings` with their checks, `domain/documents.ts` and `domain/payments.ts`, three schemas, five use cases (`loadPaymentDetails`, `updatePaymentDetails`, `updateDocumentDefaults`, `updatePortalDefaults`, `paymentDetailsDone`), `loadSettings` returning `documents` and `portal`, the three pages with their actions, the section nav entries, and "Add payment details" on the checklist.
- **Bank branch is optional;** holder, number, IFSC and bank name go together or not at all. The IFSC already names the branch.
- **"Remove bank account"** clears the bank fields in the form; saving with every bank field empty deletes the account, number included. If a new account is typed in after removing, the form asks for its number, so the old number can't be kept by accident.
- **Reminders:** without `invoices.reminders` the switch shows off and locked under an `UpgradePrompt`, and the form doesn't send the field, so the stored value stays. A trigger refuses turning it on without the feature (as for brand colour), and the 53400 error now says which feature is missing (`REMINDERS_NOT_IN_PLAN_MESSAGE`).
- **Preview without the clock in the browser:** the page works out the financial year on the server (`financialYearShortIn(timeZone)`) and the form formats `PREFIX/YY-YY/0001` as the prefix is typed.
- **Shared pieces:** `SettingSwitch` (a switch with a label and a muted line) and `PaymentScheduleEditor` in `modules/settings/components/`. `FormField` now reads errors by path, so nested names (`prefixes.invoice`, `paymentSchedule.0.label`) show their messages.
- **Switch names:** Base UI's switch is a `span` beside a hidden input, so a wrapping `<label>` names the input and not the switch. `SettingSwitch` names it with `aria-labelledby`. The GST switch on Business and tax (U12b) has the same gap; follow-up.
- **Test changes outside the unit:** the dashboard spec and the checklist unit tests expect "Add payment details"; the Settings spec expects the three new sections and checks the Member's 404 on them.
- **Size:** 19 new source files (migration, 2 domain, 5 use cases, 5 components including the schedule editor and switch, 3 pages, 3 actions files) plus about 12 changed, and 4 new test files.
