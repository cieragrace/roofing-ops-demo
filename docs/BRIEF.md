# Roofing Ops Demo — Build Brief (shared by every agent)

> This is the original scoping brief the build agents worked from. Later work added Smart Order,
> Production and Inventory & Material Costs; the README and `docs/FOUNDATION.md` describe the app
> as it is now.

Public portfolio demo: a smaller, cleaner, **clean-room** version of a private roofing-operations
portal. ALL data is fictional. No sign-ins, no server, no API calls, no env vars. The data is a
SQLite database that runs in the browser (see Stack).

## Hard rules
- **Clean-room.** You may READ the private production app for page layout/flow
  ideas only. NEVER copy code, data, names, addresses, dollar amounts, PM names, contractor names,
  supplier names, the real company or its integrations, or any real person/company.
  Never read `.env*` files or query any database.
- **Everything fictional**: Colorado-ish towns are fine (Lakewood, Arvada, etc.) but street
  addresses, people, companies, license numbers must be invented. Supplier = "Summit Supply Co."
  (fictional). Use obviously-fake license numbers (e.g. `DEMO-CO-24817`).
- **Clickable, not persistent.** Mark Paid and the permission toggles write to the in-memory
  SQLite database; the bid calculators keep their inputs in React state. Refresh = fresh demo.
  No localStorage, no reset button.
- **Static export**: `next.config` `output: "export"`; dynamic routes need `generateStaticParams`
  from seed data. `npm run build` must pass with zero errors. Must deploy free to CF Pages/Vercel.
- **Branch/commit only. Never push, never deploy.**
- Client-facing copy: professional, no contractions-heavy slang, no codenames, no em-dash overuse.
- Every dashboard count/stat is clickable and drills into its list (a standing rule).
- Minimal decoration: no decorative pills/rings/glows behind active items. Mood via color depth.

## Git hygiene (recruiters will read this history)
- `main` stays clean; each piece of work lives on its own branch: `feat/foundation`,
  `feat/estimating-ap-invoices`, `feat/contractors-materials-gm`, `feat/licensing-reports-users`,
  `chore/qa-polish`. Section branches start from `feat/foundation`.
- Small, logical commits with Conventional Commit subjects (`feat(ap): add mark-paid flow`),
  imperative mood, under 72 characters, with a short body explaining *why* when useful. No "wip", "fix stuff",
  "update", or giant catch-all commits. Each commit should build.
- End every message with a blank line + a `Co-Authored-By` trailer naming the model that wrote
  the commit (for example `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`).
- Use `git -C <path>`. No remote, never push, never merge to main (the orchestrator merges with
  `--no-ff` after review so main reads like reviewed PRs).
- No secrets, no build output, no huge binaries committed. A clear README (what it is, the
  real-world problem, stack, decisions, how to run) lands in the QA phase.

## Stack
Next.js (App Router) + TypeScript strict + Tailwind 4. **Data = SQLite in the browser**:
`db/schema.sql` + `scripts/build-db.ts` build `public/demo.db` from `src/data/*.ts` seeds; the app
loads it with sql.js (WASM) and reads/writes via parameterized queries in `src/lib/db/queries.ts`
(add queries there, additive only; never use raw seed arrays in UI). Refresh = pristine db. Fonts: Cormorant Garamond (headings) +
Inter (body) via `next/font`. Charts: hand-rolled SVG/CSS (no heavy chart lib needed).

## Brand / theme (sampled from `docs/reference/cgc-logo.png`)
| token | hex | use |
|---|---|---|
| wine | `#883C4E` | headings, primary buttons, logo, links |
| chart-replace / chart-repair | `#883C4E` / `#C49A5E` | light dashboard panel bars (ink `#6B5459`, lines `#EADBD5`) |
| gold | `#B5884D` | repair bars, highlights, paid confirmations |
| rose | muted wine-rose (~`#C98A98` on dark) | replacement bars on the dark panel |
| blush | `#FAF0EC` | page background |
| cream/white | `#FFFDFB` | cards, tiles |
| ink | ~`#2B1F23` | body text |
"Girlier but professional": soft blush page, wine + champagne-gold accents, elegant serif headings.
Logo: recreate the overlapping "CG" monogram (wine C + gold G) as an inline SVG/text component
`<Logo />` with "Ciera Grace Consulting" wordmark; transparent background. App is branded
Ciera Grace Consulting — no roofing company name.

## Layout
- **Top bar** (every page): ☰ button (left) opens a slide-in sidebar menu (hidden by default on ALL
  sizes, closes on route change / Esc / backdrop click, focus-trapped), CG logo, title.
- **Demo banner** pinned at very top, slim, wine bg / blush text, one line that rotates through:
  "Demo site · All data is fictional", "A partial version of an app built for a roofing company",
  "Real company data stays private, so this uses sample data" and
  "Click anything · Refresh anytime to reset the demo".
- **Home `/`**: (1) **Company dashboard** light cream panel: grouped bar chart per PM —
  Replace (wine) vs Repair (gold), value labels on bars, legend; below it 4 stat tiles:
  total roofs + PM count, total squares, Replace↔Repair split bar, repair count. Every bar/tile
  clicks to the filtered job list. (2) **10 section tiles** as big buttons: Estimating, Smart Order, AP / Payroll,
  Contractors, Inventory & Material Costs, Production, GM Tracker, Licensing Permits & Codes,
  Reports, Users & Permissions. Grid 5 / 2 / 1 columns (desktop/tablet/phone).
- Section pages: "← Dashboard" link, serif page title, content.
- Must look great at 390px, 768px, 1280px, 1440px. No horizontal scroll; tables become cards or
  scroll inside their own container on phones.

## Sections (route → content)
1. `/estimating` — two **working calculators**: Repair bid builder and Replacement bid builder.
   Inputs (squares, pitch, layers to tear off, shingle line, waste %, line-item add-ons for
   repair: e.g. pipe boots, flashing, ridge LF, hours). Live line-item table + subtotal/total.
   Prices pulled from the demo price list (`src/data`). "Print bid" → printed-style bid view.
2. `/ap` — AP report (open invoices grouped by contractor/vendor, aging) + Payroll Due report
   (what's due this pay week per contractor). Click any invoice → `/invoices/[id]`.
   **Mark Paid** button with confirm; updates totals everywhere in-session.
3. `/contractors` + `/contractors/[id]` — list (~6 contractors, trade, invoice counts, YTD paid,
   due). Detail: stats on top (YTD paid, due, # invoices, avg invoice), year's invoices paid + due,
   each opens `/invoices/[id]`.
4. `/invoices/[id]` — **printed-invoice look**: white page, logo, bill-to/from, invoice #, dates,
   job address, line items, totals, status stamp (PAID/DUE). "Print / Save PDF" button using
   `window.print()` with print CSS (hide chrome). Mark Paid also available here.
5. `/materials` — simplified price list from one fictional supplier (Summit Supply Co.); each item
   links to its demo inventory row (`/inventory/#inv-...`): on-hand,
   reorder point, low-stock flag.
6. `/gm-tracker` — team (PM) names, jobs in each stage (e.g. Sold → Permitted → Scheduled →
   Built → Inspected → Invoiced → Closed), count per stage, **avg days in stage**. Click a stage
   or PM to filter jobs.
7. `/licensing` + detail — licenses by municipality: license name, number, expiration, status
   (active / expiring soon / expired). Then codes & permit process per muni: code edition,
   permit steps, inspections required (mid-roof, final, ladder), made-up inspection log.
8. `/reports` — report hub; each report clickable and filtered from demo data (production by
   month, PM performance, contractor payouts, permit audit). Every number drills down.
9. `/users` — demo Users & Permissions page: user list (fictional), roles, permission matrix with
   toggles that work in-session. Clearly a demo (no real auth).
10. `/jobs` (+ `/jobs/[id]` optional) — job list target for dashboard/report drill-downs,
   filterable by PM, type (replace/repair), stage via query params (read with
   `useSearchParams` inside a Suspense boundary — static export compatible).

## Seed data size (small)
~8 PMs, ~60 jobs (≈ 60/40 replace/repair, squares 12–45 on replacements), 6 contractors with
~40 invoices across the year (mix paid/due), ~25 price-list items, 6 municipalities, 6 users.
Deterministic (no Math.random at runtime) so build is stable. All money in integer cents.

## Folder ownership (parallel phase)
- Foundation owns: config, `src/app/layout.tsx`, `src/app/page.tsx`, `src/components/shell/*`,
  `src/components/ui/*`, `src/data/*`, `src/store/*`, `src/lib/*`, `/jobs`.
- Section agents own only their route folders + `src/components/<section>/*`. Ask (in your report)
  rather than editing shared files; tiny additive exports to `src/data` are OK if noted.
