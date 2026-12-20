# FlowDesk design system

Product: FlowDesk, by Uniflex Labs. Wordmark `uniflex.lab`, product label `FlowDesk`.
Source of truth: the finalized prototype "FlowDesk Workspace" (Oct 2026), saved in this repo at `docs/design/flowdesk-workspace-prototype.html`. Open it in a browser to see any screen. Read its CSS for exact values. Do not copy its markup or JavaScript; rebuild everything as React components.

Values below come from that prototype. Rules marked (derived) are not in the prototype and fill gaps.

---

## 0. Read this first, Claude Code

**Task 1 is mandatory and happens before any feature UI is built.** The shadcn components and `globals.css` that `shadcn init` generates use shadcn's default grey palette, default fonts and default radii. They do not match FlowDesk. You must restyle them as described in section 1, then tick the boxes below and leave this section in place.

- [x] 1.1 Fonts wired (Geist, Geist Mono)
- [x] 1.2 `globals.css` tokens replaced with the FlowDesk tokens
- [x] 1.3 `@theme inline` mapping updated (colours, fonts, radii)
- [x] 1.4 Every installed shadcn component in `components/ui/` restyled (Calendar restyled in U03b; Table and Chart are restyled in U13 and U39, the units that first use them)
- [x] 1.5 Status badge variants added (Badge `tone`; `StatusPill` with `defineStatusMap` in `components/flowdesk/status-pill.tsx`)
- [x] 1.6 `/styleguide` page built and compared with the prototype
- [x] 1.7 No default shadcn look left (checks in 1.7 pass; Table and Chart excepted until their units)

Standing rules for all later work:
- **After every `pnpm dlx shadcn@latest add <component>`, restyle that component to these tokens in the same task.** Never leave a freshly added component in its default look. Never run `add` with `--overwrite` on a component that is already restyled.
- No hard-coded hex colours, pixel radii or font names in feature code. Use tokens and the component variants.
- When this file and a generated shadcn default disagree, this file wins.
- If you need something the prototype does not show, extend the existing patterns here. Do not invent a new colour or a new component style. Ask the owner if unsure.

---

## 1. Task 1: restyle shadcn and globals.css

Project setup: Next.js App Router, Tailwind v4, shadcn/ui with the **Base UI** base and the **Nova** style (`base-nova` in `components.json`). Do not re-run `shadcn init`. Keep `components.json` as it is, with `cssVariables: true` and `iconLibrary: "lucide"`. Change the look by editing the files below.

### 1.1 Fonts, in `app/layout.tsx`

Use `next/font/google` for **Geist** (weights 400, 500, 600, 700) and **Geist Mono** (400, 500). `create-next-app` usually sets these up already; confirm they are present, expose the CSS variables `--font-geist-sans` and `--font-geist-mono`, and are applied to `<body>` with `antialiased`. Remove any other font import.

### 1.2 Tokens, in `app/globals.css`

Keep the `@import` lines and the `@layer base` block that `shadcn init` generated. Replace the whole `:root { ... }` block and delete or empty the `.dark { ... }` block (FlowDesk is light only, see section 2). Use exactly this:

```css
:root {
  color-scheme: light;

  /* shadcn semantic tokens, mapped to FlowDesk */
  --background: #FFFFFF;
  --foreground: #0E0E0E;
  --card: #FFFFFF;
  --card-foreground: #0E0E0E;
  --popover: #FFFFFF;
  --popover-foreground: #0E0E0E;
  --primary: #0E0E0E;
  --primary-foreground: #FFFFFF;
  --secondary: #F4F4F1;
  --secondary-foreground: #0E0E0E;
  --muted: #F4F4F1;
  --muted-foreground: #5C5C58;
  --accent: #EBAEFC;
  --accent-foreground: #0E0E0E;
  --destructive: #A23A12;
  --destructive-foreground: #FFFFFF;
  --border: rgba(14, 14, 14, 0.10);
  --input: rgba(14, 14, 14, 0.18);
  --ring: #7A2FA6;
  --radius: 0.625rem;

  --chart-1: #7A2FA6;
  --chart-2: #B45FD4;
  --chart-3: #A9CCFF;
  --chart-4: #CDF27B;
  --chart-5: #FFCB6B;

  --sidebar: #FAFAF8;
  --sidebar-foreground: #5C5C58;
  --sidebar-primary: #0E0E0E;
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: #EBAEFC;
  --sidebar-accent-foreground: #0E0E0E;
  --sidebar-border: rgba(14, 14, 14, 0.10);
  --sidebar-ring: #7A2FA6;

  /* FlowDesk brand and surface tokens */
  --ink: #0E0E0E;
  --body: #2B2B29;
  --dim: #8E8E89;            /* decorative or tertiary text only, see section 2 */
  --surface-2: #F4F4F1;
  --surface-side: #FAFAF8;
  --line: rgba(14, 14, 14, 0.10);
  --line-strong: rgba(14, 14, 14, 0.18);

  --lilac: #EBAEFC;          /* brand highlight, active nav, accent */
  --violet: #7A2FA6;         /* links, focus ring, meters */
  --orchid: #B45FD4;
  --mist: #DCDED9;
  --lime: #CDF27B;           /* good, paid, signed */
  --sky: #A9CCFF;            /* info, sent */
  --amber: #FFCB6B;          /* warning, hero KPI tile */
  --coral: #FF9F85;          /* bad, overdue */
  --good-ink: #2F6312;
  --bad-ink: #A23A12;

  --ease: cubic-bezier(0.32, 0.72, 0, 1);
  --spring: cubic-bezier(0.34, 1.45, 0.4, 1);
}
```

### 1.3 Theme mapping, inside the existing `@theme inline { ... }` block

Keep every `--color-*` line that shadcn generated for the semantic tokens. Add or change the following. Do not remove entries shadcn needs.

```css
@theme inline {
  --font-sans: var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, "SFMono-Regular", Menlo, monospace;

  --color-ink: var(--ink);
  --color-body: var(--body);
  --color-dim: var(--dim);
  --color-surface-2: var(--surface-2);
  --color-surface-side: var(--surface-side);
  --color-line: var(--line);
  --color-line-strong: var(--line-strong);
  --color-lilac: var(--lilac);
  --color-violet: var(--violet);
  --color-orchid: var(--orchid);
  --color-mist: var(--mist);
  --color-lime: var(--lime);
  --color-sky: var(--sky);
  --color-amber: var(--amber);
  --color-coral: var(--coral);
  --color-good-ink: var(--good-ink);
  --color-bad-ink: var(--bad-ink);

  /* radii used by the prototype */
  --radius-input: 0.625rem;   /* 10px  inputs, small controls */
  --radius-row: 0.875rem;     /* 14px  task cards, list rows */
  --radius-tile: 1rem;        /* 16px  tiles, recent items */
  --radius-card: 1.125rem;    /* 18px  cards, tables */
  --radius-col: 1.25rem;      /* 20px  board columns, client cards */
  --radius-panel: 1.5rem;     /* 24px  hero panels, portal hero */

  --ease-flow: var(--ease);
  --ease-spring: var(--spring);
}
```

Also add the number utility, the keyboard focus ring and the reduced-motion rule:

```css
@layer utilities {
  .num { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
}
@layer base {
  :focus-visible { outline: 2px solid var(--violet); outline-offset: 2px; border-radius: 8px; }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
  }
}
```

### 1.4 Restyle every component in `components/ui/`

Edit the generated files (they are ours). Put changes in the component's `cva` variants and base classes, not in call-site `className` overrides. Follow the data-attribute selectors (`data-checked`, `data-open` and similar) that the Base UI version already uses.

| Component | FlowDesk style |
|---|---|
| **Button** | Fully rounded (`rounded-full`). Weight 600. **default** = filled ink, white text, hover `#2A2A28` and lift `-translate-y-0.5`. **outline** = transparent, `border-[1.5px] border-ink`, hover fills ink with white text. **secondary** = `surface-2` fill. **ghost** = hover `surface-2`. **link** = violet, 600, underline on hover. **destructive** (derived) = `bad-ink` fill, white text. Sizes: sm `px-3 py-[5px] text-[13px]`; default `px-[18px] py-2`; lg `min-h-[46px] px-[22px] text-[15px]` (used in the client portal). Press: `active:scale-[0.97]`. Transition 350–500ms with `--ease`. Icon size 16. |
| **Input, Textarea** | `rounded-input`, `border-[1.5px] border-line-strong`, `px-3 py-[11px]`, white fill. Focus: border becomes `ink`, no glow. Search field in the top bar is a pill (`rounded-full`) with a leading icon and a `⌘K` hint. |
| **Select, Combobox, Dropdown menu, Popover, Command** | Popover surface: white, `border border-line`, `rounded-row`, soft but minimal shadow (derived: `shadow-[0_12px_32px_-12px_rgba(14,14,14,.25)]`). Items: `rounded-lg`, hover `surface-2`, selected row lilac at 30%. |
| **Checkbox** | 18px, `rounded-[5px]`, `border-[1.5px] border-line-strong`. Checked: ink fill, white tick. |
| **Switch** | 32 by 18 pill. Off `line-strong`, on `ink`. Thumb 14px white with a spring transition. |
| **Tabs** | Segmented pill: track `surface-2` with `border-line`, `rounded-full`, padding 4. Active tab ink fill, white text. Inactive muted, 600, 13px. |
| **Badge** | Pill, 12px/16px, weight 600, `px-2.5 py-[3px]`, ink text. See 1.5 for variants. |
| **Card** | White, `border border-line`, `rounded-card`, padding 20, **no shadow**. Optional header band: title row with a bottom border, `-mx-5 px-5 py-4`. |
| **Table** | Do not use zebra rows. Header row `#FAFAF8`, 11px uppercase, tracking `.04em`, weight 600, muted. Rows: padding `11px 20px`, bottom border `line`, 13px, hover `surface-2`, selected lilac at 25%. Wrapper `rounded-card border border-line overflow-hidden`. Implement with TanStack Table and CSS grid columns per table. |
| **Dialog, Sheet** | Sheet is the main detail panel: slides from the right, 460px wide (full width on mobile), fill `surface-side`, left border `line`, slide 600ms with `--ease`. Scrim `rgba(0,0,0,.4)`. Dialog uses `rounded-panel`. |
| **Avatar** | 30px circle, initials 11px weight 600, ink text on a palette colour, 2px white ring. Groups overlap by 8px. |
| **Progress** | 6px track `surface-2` with an inset `line` ring. Fill ink (or violet for the main meter). Animate width over 1.2s with `--ease`. |
| **Sonner toast** | Black pill (`bg-ink text-white rounded-full`), bottom centre, check icon, 500 weight, auto-hide about 2.4s. |
| **Skeleton, Tooltip** (derived) | Skeleton `surface-2`. Tooltip ink fill, white 12px text, `rounded-lg`. |
| **Sidebar** | Fill `surface-side`, right border `line`, width 248px. Items are 40px tall pills. Active item lilac with ink text. See 3. |

> **Progress note (U02a, Nov 2026):** restyled: Button (with `loading`), Input, Textarea, Input group (`shape="pill"` for search), Label, Checkbox, Radio group, Switch, Segmented control (`components/ui/segmented-control.tsx`, 2 to 5 options; `value={null}` for a required choice with no default, U07b), Tabs, Select, Combobox, Dropdown menu, Popover, Command, Tooltip, Dialog, Sheet (right detail panel, left mobile drawer), Avatar (`tone`), Badge (`tone`), Card, Alert, InputOTP, Separator, Skeleton, Sonner. Shared popup classes live in `components/ui/popup-styles.ts`; the popover shadow is the `shadow-pop` token. Still in the default look, on purpose: Table (U13), Chart (U39).

> **Progress note (U03b, Nov 2026):** Calendar restyled: mono day numbers, today as an ink disc, the selected day violet, Monday first, uppercase muted weekdays, lucide chevrons. Money and date components in `components/flowdesk/`: `MoneyDisplay` (`tone`: default, muted, bad; `signed`), `MoneyInput` (₹ prefix, bigint paise, regroups on blur), `DateDisplay` (`<time>`, `mono` for tables, `withTime`), `DatePicker` (field-shaped button, Calendar in a popover, `YYYY-MM-DD` in and out). Feature code shows money and dates only through these (LB-01). `tests/lint/design-tokens.test.ts` fails CI on hex colours, stock greys or `dark:` in `app/` and `components/`.

> **Progress note (U10b, Dec 2026):** Progress restyled (`components/ui/progress.tsx`): 6px `surface-2` track with an inset `line` ring; `tone` ink (default), violet (main meter), warning (amber, 80% of a limit) and full (coral, 100%). Alert gained a `warning` tone (amber). Small uppercase labels on `surface-2` or white use `muted-foreground`, not `dim`: `dim` fails contrast at 11px there (axe).

### 1.5 Status badge variants

Add a `tone` variant to `Badge` and a small `StatusPill` wrapper in `components/flowdesk/status-pill.tsx`.

| Tone | Fill | Text | Used for |
|---|---|---|---|
| `neutral` | `surface-2` with inset 1px `line-strong` | muted | Draft |
| `info` | `sky` | ink | Sent |
| `good` | `lime` | ink | Paid, Signed, In delivery, All paid |
| `warn` | `amber` | ink | Filling up, due soon |
| `bad` | `coral` | ink | Overdue, Almost full |
| `accent` | `lilac` | ink | Awaiting sign-off, Waiting for client, counts |
| `ink` | `ink` | white | Strong emphasis |

State mapping used in the prototype:
- Invoice: draft is neutral, sent is info, **overdue is bad and is computed (sent and past its due date), never stored**, paid is good.
- Scope of work: draft neutral, "Awaiting sign-off" accent, "Signed" good, "In delivery" good.
- Forms: draft neutral, "Waiting for client" accent, "Answered" good.

### 1.6 Styleguide page

Build `app/(dev)/styleguide/page.tsx`. It must call `notFound()` in production (`lib/styleguide.ts`), unless `STYLEGUIDE_ENABLED=true`, which only the Playwright test server sets so the gallery's axe and keyboard tests can run against a production build. The page needs no sign-in. Render every restyled component in all variants and states, plus the page patterns from section 4. Compare it side by side with the prototype before ticking 1.6.

### 1.7 Checks before ticking 1.7

Run these and fix what they find:
- `grep -rnE "#[0-9a-fA-F]{3,8}\b" app components lib --include=*.tsx` shows no hex colours outside `globals.css` and the PDF templates.
- `grep -rnE "\b(zinc|slate|gray|neutral|stone)-[0-9]+" app components lib` shows nothing.
- `grep -rn "rounded-md\|rounded-lg" components/ui` shows only deliberate uses from the table.
- `pnpm typecheck` and `pnpm lint` pass.
- The styleguide page has no dark-mode classes (`dark:`).

---

## 2. Foundations

**Look in one line:** bright white canvas, light grey sidebar with a lilac pill for the active item, black pill buttons, flat colour-block tiles, almost no shadows.

**Light only.** There is no dark theme. Do not add `dark:` classes, and do not keep shadcn's `.dark` colours.

**Colour use**
- Ink `#0E0E0E` for text, primary buttons, headings, strong borders.
- Lilac `#EBAEFC` is the brand highlight: active nav item, accent badge, highlights behind words in big headings, selected rows (at 25–30%).
- Violet `#7A2FA6` for links, focus ring and progress meters.
- Lime, sky, amber and coral are **status and tile colours**. Use them for pills, KPI tiles and avatars, not for decoration or text.
- Never introduce a colour that is not in section 1.2.
- Text on any coloured fill is ink.

**Contrast rules.** `--muted-foreground` (`#5C5C58`) passes AA on white and is the lightest colour allowed for text people must read. `--dim` (`#8E8E89`) is about 3.3:1 on white, so use it only for tertiary hints, timestamps next to stronger text, and decoration. Never use it for the only copy of important information.

**Typography**
- Sans: Geist. Mono: Geist Mono for money, invoice numbers, dates in tables, counts and percentages. Always use the `.num` utility on numbers that line up.
- Body 14px/20px. Small 12px/16px. Table text 13px. Section titles 16–18px/24px weight 700. Page title 40px/44px weight 700. Login hero up to 68px. Big KPI figure 27px/34px mono weight 500.
- Headings: weight 700, tracking tight (`-0.03em` to `-0.055em` as size grows), `text-wrap: balance`.
- Eyebrow: 12px/16px uppercase, weight 600, tracking `.04em`, muted, with a 10px rounded square in a palette colour before it.
- Highlighted words in hero headings sit on a lilac background with `rounded-xl` and `px-2`.
- The only gradient in the system is the login hero text, black to `#666`.

**Radii**: inputs 10, rows 14, tiles 16, cards 18, columns 20, panels 24, pills and buttons 999. Cards, tables and columns use a 1px `line` border and no shadow. Shadows exist only for the floating assistant button, the drag ghost on the task board, and popovers.

**Spacing**: content padding 32px; gap between page sections 24px; gap in card grids 16px; card padding 20px (16px on tiles).

**Motion**: easing `--ease` for movement and fades, `--spring` for small bouncy things (checkbox, switch thumb, folder tabs). Durations 300–600ms. A new view fades and rises 6px over 500ms. Respect `prefers-reduced-motion` (the prototype does not; the base layer in 1.3 handles it).

**Icons**: `lucide-react`, `strokeWidth={1.8}`, 18px in navigation, 16px inside buttons and pills. The prototype draws its own 24px stroke icons with round caps. Pick the nearest Lucide icon; do not draw custom SVGs.

**Language**: short, plain, sentence case. Human state labels ("Awaiting sign-off", "Waiting for client", "Plenty left"), never raw enum values. No emoji. Buttons say what happens ("New invoice", "Message the studio").

**Numbers**: INR with the rupee sign and Indian digit grouping (`new Intl.NumberFormat("en-IN")`). Store paise; format at the edge. Dates `09 Nov 2026` in tables.

---

## 3. App shell

**Layout**: two columns. Fixed 248px sidebar, then the main column. Main = sticky top bar, then the view in a column with `max-width: 1320px`, padding `32px`.

**Sidebar** (sticky, full height, scrolls inside):
1. Brand lockup: logo image, a 1px divider, then "FlowDesk" 14px weight 600 muted. Use the brand SVG from `public/brand/`. Do not recreate the logo and do not use CSS filters on it.
2. Section label (11px uppercase `dim`), then nav items.
3. For business admins: a "Clients and projects" group. Each client is a collapsible row with a 18px coloured square holding the client's initial; children are project rows with a mono completion percentage.
4. Account group: Upgrade plan, Settings.
5. A card (`surface-2`, `rounded-tile`) at the bottom showing plan and seats, with a short sentence and a "See plans" link.
6. Workspace switcher row with a help button.

Nav item: 40px high, `rounded-full`, icon 18, label 600. Idle muted, hover `surface-2` with ink text, active lilac with ink text. Badge on the right: mono 11px pill. A badge that needs action ("3 to review", "2 late", "4 new") uses coral and weight 600.

**Navigation by role** (labels and order from the prototype):
- **Business admin or freelancer**: Dashboard, Tasks, Calendar, Meetings, Invoices, Rate card, Scope of work, Forms, Clients, Leads, Portfolio (freelancers only), Team (businesses only), Client portal, Chat, Docs, Marketplace, then Upgrade plan and Settings.
- **Team member**: My work, My tasks, Calendar, Meetings, Forms, Chat, Docs, Settings.
- **Client** (portal): My project, Shop, Scope of work, Messages.

Scope note: the prototype shows more screens than the five-week MVP. Build only what the build plan lists, in the order it lists. When a later screen arrives, build it with the patterns here.

**Top bar**: sticky, white at 86% with a blur, bottom border `line`. Left: breadcrumb `Workspace / Page` (current page bold, ink). Right: search pill (hidden under 1100px), notification icon button with a small orchid dot, and one primary action button ("New invoice" on the dashboard). A mobile menu button replaces the sidebar toggle under 980px.

**Responsive**: breakpoints 1280, 1200, 1100, 980, 820, 640. At 980px and below the sidebar becomes a left drawer (86% wide, max 300px, rounded right corners, scrim `rgba(0,0,0,.35)`). KPI grids go from 4 to 2 columns at 1200px and two-column layouts become one column at 1100px. Keep a 16px minimum side gutter and respect safe-area insets.

---

## 4. Page patterns

**Page header**: eyebrow, then `h1` (40/44), then a sub line (16/24, muted, max 62 characters wide), with actions aligned right and wrapping on small screens.

**KPI tile**: `rounded-card`, 1px `line`, padding `16 20`, label 13px 600 muted, value 27px mono, caption 12px muted. Clickable tiles lift 2px and get an ink border on hover. The single "hero" tile on a page is filled amber with its text at 66% ink.

**Dashboard**: a row of four KPI tiles, then a two-column row (chart and "Needs attention" list), then tasks and recent items. The "Needs attention" list is a card with a coral count pill; each row has a 36px tinted icon square, a title, a one-line detail and a violet action word on the right.

**Charts**: Recharts via shadcn chart. Tick labels in mono 10px muted. Use the chart tokens in order (violet, orchid, sky, lime, amber). Round the bars. No gridline clutter.

**Lists and tables**: see the Table row in 1.4. Filters above a table are a segmented tab group with mono counts. Bulk selection shows a black pill bar under the table with the count and one outlined action.

**Task board**: three columns (To do, Doing, Done), each `surface-2`, `rounded-col`, padding 12, header row with a 10px colour square, uppercase label and a mono count. Cards are white with a 1px border, `rounded-row`, padding 12. A card shows a checkbox and title, a small project pill, assignee avatar, due date, and a drag handle at top right. Dragging uses dnd-kit; the card being moved leaves a dashed, 45%-opacity placeholder, and the target column highlights (To do amber, Doing sky, Done lime at about 60%) with an ink inset border and a dashed "Drop here" hint. Done titles are struck through and dim.

**Client cards**: `rounded-col`, 44px rounded initial square in the client's colour, name 16px, two-by-two grid of label/value cells on `surface-2`. Missing values show in `bad-ink`.

**Documents and scope of work**: list on the left (300px), document on the right. Selected list row is sky. A document has a title block, a four-cell key facts grid, then sections with 11px uppercase headings: deliverables as ticked lists, milestones as a dotted timeline, payment stages as small cards (the next due one is amber), and a two-box signature area with a dashed border. The signing form is a lime panel with a checkbox, name field and a black pill button.

**Chat**: thread list left (300px), conversation right. Bubbles: other person white with border and a small bottom-left corner; own messages ink with white text and a small bottom-right corner; system lines centred, dashed border, muted. Composer is a pill input with a send button.

**Detail drawer** (right sheet, 460px): used for opening an invoice, task, client or file without leaving the list.

**Invoice builder**: two columns, form on the left and live preview on the right. Line items in a grid (description, quantity, rate, remove). Totals block with a 1.5px ink rule above the grand total. GST fields and tax heads follow the GST spec in the backbone, not the prototype's simplified sample.

**Empty state**: dashed 1.5px `line-strong` border, `rounded-row`, muted centred text that says what will appear and how to add the first item.

**Client portal** (what clients see): a centred column, `max-width: 860px`, 28px padding, generous 15px/24px text and 46px-high buttons. Order: a lime hero panel (`rounded-panel`, 40px headline, project name, step progress bars), then "To do" cards (42px tinted icon, uppercase kind label, bold title, supporting text, buttons; an overdue item gets a coral border), then project progress with a dotted step list, activity feed, files grid and invoice history. A payment card shows the UPI QR on the left and copyable bank details on the right, with a field for the client to enter a payment reference. Keep the tone friendlier and the type larger than the staff app.

**Payments block on invoices**: show the UPI QR only when the workspace has a UPI ID and the invoice is in INR, issued, with a balance due (see the GST invoicing spec). Bank details sit beside it.

**Floating assistant button**: 60px ink circle with a lilac ring, bottom right, opens a chat panel. This is the prototype's "Flo" AI assistant. It is not in the MVP build plan, so skip it until the plan includes it.

**Login**: split screen. Left half `surface-2` with a faint dot grid, a small cluster of flat colour tiles (lilac, violet, lime, orchid circle, mist pill) and the hero headline. Right half a centred card (max 400px): title, a two-option segmented control (Business or freelancer / Client), email and password fields, a black pill submit button.

---

## 5. Documents and PDFs (derived)

Invoice and contract PDFs (react-pdf) use Geist, ink on white, 1px `line` rules, and at most one lilac accent. No coloured fills behind legal text. GST fields (supplier and client GSTIN, SAC, tax heads, place of supply, invoice number) must stay legible at A4 print size. Money in Geist Mono. The UPI QR prints at about 28mm.

---

### Email

App emails (`emails/`, React Email) and Supabase Auth emails (`supabase/templates/`) follow the same look: white card with a 1px `line` border on `surface-2`, `card` radius, ink text, a black pill button, the studio's name on top, "Sent with FlowDesk by Uniflex Labs" in muted text at the foot. Email clients don't support CSS variables or web fonts, so emails use literal colour values and a system font stack. **Recorded exception to "no hard-coded colours":** the values live once in `emails/theme.ts`, mirrored from section 1.2, and are repeated only in `supabase/templates/*.html`. No images, shadows or gradients.

---

## 6. Never do

- Do not leave shadcn's default grey palette, default radii or default focus rings in place.
- Do not add dark mode, gradients, glass effects, drop shadows on cards, or emoji.
- Do not use `rounded-md` or `rounded-lg` as a lazy default; pick the radius from section 1.3.
- Do not use any colour outside section 1.2, or the status colours as text colours.
- Do not store invoice status or overdue state; compute them.
- Do not hard-code colours, fonts or radii in feature components.