# Foundation notes (read before building a section)

Next.js 16 App Router, TypeScript strict, Tailwind 4, static export (`output: "export"`,
`trailingSlash: true`). No server, no API, no env vars. Data is a SQLite file opened in the
browser with sql.js. This Next.js version has breaking changes: check
`node_modules/next/dist/docs/` before using an API from memory (`params` is a Promise; Cache
Components are off because they do not work with static export).

```
npm run dev -- -p 3061   # predev rebuilds public/demo.db
npm run build            # prebuild rebuilds public/demo.db, then exports to out/
npm run lint
npm run db:build         # schema + seed -> public/demo.db (+ copies sql-wasm.wasm)
npm run db:check         # smoke test: every query and write, run in Node
```

## File map

| Path | What |
|---|---|
| `db/schema.sql` | SQLite schema (tables, FKs, CHECKs, indexes, the stock trigger, the `invoice_totals` and `material_order_totals` views) |
| `scripts/build-db.ts` | Builds `public/demo.db` from schema + `src/data` (gitignored artifact) |
| `scripts/check-db.ts` | Query-layer smoke test |
| `src/data/*.ts` | Fictional seed data + all shared types (`types.ts`). Source of truth for the db |
| `src/lib/db/queries.ts` | **The query API.** Every read and write, parameterized SQL |
| `src/lib/db/DemoDbProvider.tsx` | Loads the db; `useDemoDb()`, `useQuery()` |
| `src/store/demo-store.tsx` | `useDemoStore()`: the in-session actions |
| `src/lib/format.ts` | Money, date, number formatters |
| `src/lib/selectors.ts` | Row-level helpers: `jobsHref`, statuses, aging, `licenseStatus` |
| `src/lib/sections.ts` | The 10 sections (home tiles + menu) |
| `src/lib/inventory.ts` | Reorder rule (`suggestedOrderQty`), line cost and move sign. Pure, shared by the query layer, the sheet and `check-db` |
| `src/lib/smart-order.ts` | Smart Order quantity rules and totals. Pure functions, shared by the form, the seed and `check-db` |
| `src/lib/periods.ts` | Report periods: `ytd`, `q1` to `q4`, `YYYY-MM` -> date range and label. `periodRange` is for SQL (month ends as day 31); `periodDisplayRange` gives real calendar dates for print |
| `src/components/shell/*` | `Shell` (banner, top bar, menu), `PageHeader`, `Logo`, `SectionIcon` |
| `src/components/ui/*` | UI kit (below) |
| `src/components/home/*`, `src/components/jobs/*`, `src/app/jobs/*` | Dashboard and Jobs (foundation-owned) |

## Data layer

**Flow:** `src/data/*.ts` (seed) -> `scripts/build-db.ts` -> `public/demo.db` (about 170 KB) ->
fetched once per page load and opened in memory by sql.js (WASM, 688 KB) -> queried through
`src/lib/db/queries.ts`. Writes run real SQL against the in-memory copy only. A refresh reloads
the pristine file; that is the reset. There is no localStorage.

Store actions: `markInvoicePaid(id)`, `togglePermission(role, permission)` and
`markDocumentReceived(contractorId, docType)` (renews or inserts the document dated today; status then
re-derives from `DEMO_TODAY`, see `documentStatus` in `src/lib/selectors.ts`).

`DemoDbProvider` wraps every page (root layout). Children render only when the database is
ready, so a query never sees a missing db. While loading it shows the CG mark; on failure it
shows an error card with a retry button. First load measures about 50 to 60 ms locally
(`performance.getEntriesByName("demo-db-load")`).

### Schema overview

| Table | Key columns | Notes |
|---|---|---|
| `meta` | key, value | `demo_today` |
| `pms` | id, name, first_name, territory, sort_order | |
| `stages` | id, label, position | sold ... closed |
| `jobs` | id, number, customer, address, town, muni_id, pm_id, type, squares, shingle_item_id, stage, contract_cents | FKs to pms, municipalities, price_items, stages |
| `job_stage_events` | (job_id, stage), reached_on | one row per stage reached |
| `contractors` | id, name, trade, contact_name, terms_days, since | |
| `invoices` | id, number, contractor_id, job_id, issue_date, due_date, paid_date, status, memo | CHECK: paid exactly when `paid_date` is set |
| `invoice_lines` | (invoice_id, position), description, qty, unit, unit_cents | |
| `invoice_totals` (view) | invoice_id, total_cents | use this for every total |
| `price_items` | id, sku, name, category, unit, price_cents, coverage, units_per_square | Summit Supply Co. |
| `inventory` | item_id, opening_on_hand, on_hand, reorder_point, location, last_counted, unit_cost_cents (average cost paid; NULL = no cost history), do_not_reorder | Shelved items only; special-order items have no row. `on_hand` is maintained by a trigger: opening plus the signed move lines |
| `inventory_moves` | id (`8001`..), type (`pull` / `return` / `adjustment` / `receive`), moved_on, job_id, order_id, note | CHECK: pull and return need a job, the others none; `order_id` only on a receive. Unique index: one receive per order |
| `inventory_move_lines` | (move_id, item_id), qty, counted_qty | qty positive, except an adjustment (signed, never 0; `counted_qty` is the count). Trigger `trg_move_line_stock` changes `inventory.on_hand` (and `last_counted` for an adjustment) on insert |
| `municipalities` | id, name, county, code_edition, reroof_permit_required, permit_fee_cents, permit_turnaround_days, permit_portal | CHECK: no permit means no permit fee |
| `inspectors` | id, muni_id, name | building inspectors per municipality |
| `licenses` | muni_id, name, number, issued, expiration | number must start `DEMO-` |
| `code_notes`, `permit_steps` | (muni_id, position), text | ordered lists |
| `inspection_requirements` | (muni_id, type), required, note | mid-roof / final / ladder |
| `inspections` | id, muni_id, job_id, inspector_id, type, date, result, note | the inspection log |
| `contractor_required_documents`, `contractor_documents` | (contractor_id, doc_type) | Which of `w9`, `coi`, `workers_comp`, `agreement`, `license` each contractor needs; one current document per type. CHECK: only the W-9 has no `expires_on` |
| `roles`, `permissions`, `role_permissions`, `users` | | permission matrix is `role_permissions` |
| `job_measurements` | job_id, pitch, ridge_lf, hip_lf, rakes_lf, eaves_lf, valleys_lf, step_flashing_lf, pipe_boots, vents | roof take-off, replacement jobs only |
| `material_orders` | id, number, job_id (nullable), customer, address, status, created_on, delivery, delivery_date, instructions, crew_notes, notes, squares, pitch, waste_pct, the six LF columns, tax_bp, delivery_fee_cents, seeded | CHECK: will call carries no delivery fee. `seeded = 0` for orders saved in the session |
| `material_order_lines` | (order_id, position), item_id, description, basis, qty, unit, unit_cents, edited | FK to price_items; `basis` is the rule note |
| `material_order_totals` (view) | order_id, line_count, materials_cents | tax and delivery are added by `orderTotals()` in the query layer |

Money is INTEGER cents. Dates are ISO `YYYY-MM-DD` TEXT. "Overdue" is derived
(`status = 'due' AND due_date < demo today`), never stored.

### Query API (`import { ... } from "@/lib/db/queries"`)

Every function takes `db` first. Rows are camelCase and extend the types in `src/data/types.ts`.

| Function | Returns |
|---|---|
| `getPms(db)` | `PM[]` |
| `getJobs(db, { pm?, type?, stage?, muni?, month?, sold?, built?, shingle? })` | `JobRow[]` (Job + `pmName`, `muniName`, `shingleName`, `stageDates`), newest first. `month` = built month `YYYY-MM`. `sold` and `built` take a period key (`ytd`, `q1` to `q4`, `YYYY-MM`); `shingle` is a price-list id |
| `getJob(db, id)` | `JobRow \| undefined` |
| `getPmProductionSummary(db)` | `PmSummary[]`: per PM `replace`, `repair`, `total`, `squares`, `contractCents` |
| `getCompanyStats(db)` | `{ roofs, pmCount, squares, replace, repair, contractCents }` |
| `getStageSummary(db, pmId?)` | `StageSummary[]`: per stage `count` (jobs there now) and `avgDays` in stage |
| `getPmStageMatrix(db)` | `PmStageCell[]`: one cell per PM and stage with `count` and `avgDays` |
| `getProductionByMonth(db)` | `MonthProduction[]`: per built month `replace`, `repair`, `squares`, `contractCents` |
| `getInvoices(db, { contractorId?, jobId?, status? })` | `InvoiceRow[]` (Invoice + `lines`, `totalCents`, `contractorName`, `jobNumber`, `jobCustomer`, `jobAddress`, `jobTown`). `status`: `paid`, `due`, `overdue` |
| `getInvoice(db, id)` | `InvoiceRow \| undefined` |
| `getInvoiceTotals(db, filter?)` | `InvoiceTotals`: counts and cents for paid / due / overdue, `avgCents` |
| `getApAging(db)` | `ApAgingCell[]`: open AP per contractor and aging bucket |
| `getPayrollDue(db, weekStart, weekEnd)` | `PayrollDueRow[]`: per contractor, due in the pay week and carried over |
| `getContractors(db)`, `getContractor(db, id)` | `Contractor` |
| `getContractorSummaries(db)`, `getContractorSummary(db, id)` | `ContractorSummary` = Contractor + InvoiceTotals |
| `getPriceList(db)` | `PriceItem[]` |
| `getInventory(db)` | `InventoryItemRow[]` (row + name, sku, category, unit, list `priceCents`, `low`, `unpriced`, `valueCents`). `id` is the anchor `inv-<itemId>` |
| `getInventorySummary(db)` | `{ items, low, valueCents, unpriced }` |
| `getStockValueByCategory(db)` | `StockValueRow[]`: per category `items`, `qty`, `valueCents`, `unpriced` |
| `getReorderList(db)` | `ReorderRow[]`: at or below reorder point, never do-not-reorder; `suggestedQty` (restock to 2x the point, min 1), `lineCents` (null when unpriced) |
| `getInventoryMoves(db, { jobId?, orderId?, itemId?, limit? })` | `InventoryMoveRow[]` (type, date, job and order numbers, `lines` with names), newest first |
| `getMunicipalities(db)`, `getMunicipality(db, id)` | `MunicipalityRow` (license, codeNotes, `permit.required`, permit.steps, inspections, inspectors, `jobCount`) |
| `getInspectionLog(db, { muniId?, jobId? })` | `InspectionRow[]` (with `inspector` name), newest first |
| `getInspectionSchedule(db, muniId?)` | the log plus upcoming finals (`result: "scheduled"`, `inspector: null`) |
| `getPermitAudit(db)` | `PermitAuditRow[]`: jobs with a permit or inspection gap |
| `getPermitCoverage(db)` | `PermitCoverageRow[]`: permits and finals per municipality, with `permitRequired` |
| `getUsers(db)`, `getRoles(db)`, `getPermissions(db)` | users (with `roleName`), roles, permissions |
| `getRolePermissions(db)` | `PermissionMatrix` (`Record<RoleId, PermissionId[]>`) |
| `getContractorDocuments(db, contractorId?)` | `ContractorDocRow[]`: every required document type with derived `status` (`current`, `expiring` within 30 days, `expired`, `missing`), `daysLeft`, carrier, reference. A missing type is synthesized (no row) |
| `getComplianceIssues(db)` | `ContractorDocRow[]` that are not `current` |
| `getComplianceSummaries(db)` | `ComplianceSummary[]`: per contractor `required`, `current`, `expiring`, `expired`, `missing`, `issues` |
| `markDocumentReceived(db, contractorId, docType)` | write: INSERT or renew (UPDATE) the document as received today; expires in a year, W-9 never |
| `getProductionSummary(db, from, to)` | `PmProductionRow[]`: per PM `sold`, `built`, `builtReplace`, `builtRepair`, `squaresBuilt`, `revenueBuiltCents` in a date range |
| `getSoldBuiltByMonth(db)` | `SoldBuiltMonth[]`: jobs sold and roofs built per month |
| `getBuiltByShingle(db, from, to)`, `getBuiltByMunicipality(db, from, to)` | `ProductionBreakdownRow[]`: `id`, `label`, `count`, `squares` |
| `getJobMeasurements(db, jobId)` | `JobMeasurements \| undefined` |
| `getMaterialOrders(db, { jobId? })`, `getMaterialOrder(db, id)` | `MaterialOrderRow` (MaterialOrder + `lines`, `jobNumber`, `lineCount`, `seeded`, `materialsCents`, `taxCents`, `deliveryCents`, `totalCents`), newest first |
| `markInvoicePaid(db, id)` | write: UPDATE one due invoice to paid |
| `saveMaterialOrder(db, draft)` | write: INSERT one draft order and its lines in a transaction; returns the new id (`7005`..) |
| `getJobNetPulled(db, jobId)` | `{ itemId, qty }[]`: what the job has pulled and not yet returned, the most it can return |
| `logInventoryMove(db, { type: "pull" \| "return", jobId, movedOn?, note?, lines })` | write: one move with its lines in a transaction; duplicate items are added together; a pull above stock on hand, or a return above what the job has pulled and not returned, throws and writes nothing. Returns the move id |
| `recordCount(db, { itemId, counted })` | write: an `adjustment` move for counted minus on hand. Throws when the count matches |
| `receiveMaterialOrder(db, orderId)` | write: marks the order delivered and inserts a `receive` move for its stocked lines. Idempotent (a delivered order is left alone). Returns `{ moveId, alreadyReceived, received, skipped }` |
| `togglePermission(db, roleId, permissionId)` | write: INSERT or DELETE one `role_permissions` row |
| `all<T>`, `one<T>`, `exec` | low-level helpers for new queries |

### Using it

```tsx
"use client";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInvoices } from "@/lib/db/queries";
import { useDemoStore } from "@/store/demo-store";

const rows = useQuery((db) => getInvoices(db, { contractorId }), [contractorId]); // sync, no loading state
const { markInvoicePaid, markDocumentReceived, togglePermission, saveMaterialOrder, logInventoryMove, recordCount, receiveMaterialOrder } = useDemoStore(); // writes; every useQuery re-runs
```

`useQuery(fn, deps)` re-runs when `deps` change and after any write (a `version` counter bumps).
For a custom write: `useDemoDb().write((db) => exec(db, "UPDATE ...", { $id: id }))`.

### Adding a query (section agents)

1. Add a named, exported function to `src/lib/db/queries.ts`, at the end of its group.
   **Additive only**: do not change the shape of an existing function.
2. Bind every value: `all<Row>(db, "... WHERE x = $x", { $x: value })`. Never interpolate or
   concatenate values into SQL. Optional filter: `($x IS NULL OR col = $x)`.
3. Alias columns to camelCase, export the row type, and add one assertion to
   `scripts/check-db.ts`.
4. Need a new column or table? Add it to `db/schema.sql`, `src/data`, and `scripts/build-db.ts`
   together, and say so in your report.

**Rule: UI never reads the raw arrays in `src/data`.** The only allowed imports from `@/data`
in UI code are types and constants (`STAGES`, `STAGE_LABELS`, `JOB_TYPE_LABELS`, `DEMO_TODAY`,
`COMPANY`, `SUPPLIER`, and the calculator config in `rates.ts`: `PITCH_OPTIONS`, `LABOR_RATES`,
`REPAIR_ADD_ONS`). The shingle lines offered in the replacement calculator are the price-list
rows in the Shingles category that have `units_per_square`, read with `getPriceList`. The one
exception to the rule is `generateStaticParams`, which runs at build time.

## Dynamic routes

```tsx
// src/app/contractors/[id]/page.tsx  (server file)
import { contractors } from "@/data/contractors";       // seed data, build time only
export const dynamicParams = false;
export function generateStaticParams() { return contractors.map((c) => ({ id: c.id })); }
export default async function Page({ params }: PageProps<"/contractors/[id]">) {
  const { id } = await params;
  return <ContractorDetail id={id} />;                   // "use client"; queries by id
}
```

See `src/app/jobs/[id]/page.tsx` + `src/components/jobs/JobDetail.tsx` for the full pattern.
URL ids: jobs `1001`.., invoices `4101`.., material orders `7001`.., contractors / municipalities are slugs.

**Rows created in the session** have ids that do not exist at build time, so they cannot have a
generated page. Material orders use two routes: `/orders/[id]/` for the seeded ones and
`/orders/view/?id=` (read in Suspense) for the rest. Always link with `orderHref(order)` from
`@/lib/selectors`, and navigate with `<Link>` or `router.push`: a full page load resets the database.
Query-string pages must read `useSearchParams` inside `<Suspense>` (see `src/app/jobs/page.tsx`).

## Smart Order (`src/lib/smart-order.ts`, `src/components/orders/*`)

`buildSmartOrder(input, prices, overrides)` returns the lines (each with `autoQty`, `qty`, `basis`,
`edited`, an optional `flag`), the totals, the waste percent and `steep`. Constants are in
`SMART_ORDER_RULES`. `orderTotals(lines, taxBp, deliveryFeeCents)` is the only place tax is
rounded; the form, the seed and the query layer all call it. `percentLabel(pct)` prints a rate with up to
two decimals ("7.25%"). The Estimating replacement bid uses `orderSquaresFor` and `bundlesForSquares` too, so a
bid and an order for the same roof ask for the same bundles. `MaterialOrderPaper` renders the
printed form from a saved row or from an unsaved preview. Add a rule in the pure module first, then
assert it in `scripts/check-db.ts`.

## Shell

- `Shell` (root layout): demo banner, sticky top bar, ☰ menu. Nothing to do per page.
- `<PageHeader title subtitle? back? backHref? backLabel? actions? />`: "← Dashboard" link by
  default; `back={false}` hides it; `actions` holds buttons (hidden in print).
- `<Logo variant="full" | "compact" | "mark" tone="color" | "light" />`.

## UI kit (`src/components/ui/*`, one file per component)

| Component | Props |
|---|---|
| `Card` | `title?`, `action?`, `padding?: "none" \| "sm" \| "md" \| "lg"`, `className?`, `id?` |
| `StatTile` | `label`, `value`, `href` (required), `hint?`, `tone?: "light" \| "dark"`, `children?` |
| `Button` | `variant?: "primary" \| "secondary" \| "gold"`, `size?: "sm" \| "md"` + button attributes |
| `ButtonLink` | `href` + same `variant`, `size` |
| `Badge` | `tone?: "gold" \| "wine" \| "solid" \| "sage" \| "rose" \| "neutral"` |
| `StatusBadge` | `status`: paid, due, overdue, active, expiring, expired, pass, fail, ok, low, replace, repair, inactive; `label?` |
| `DataTable<T>` | `columns: Column<T>[]`, `rows`, `rowKey`, `caption`, `rowHref?`, `footer?`, `empty?` |
| `ConfirmDialog` | `open`, `title`, `children?`, `confirmLabel?`, `cancelLabel?`, `confirmVariant?`, `onConfirm`, `onCancel` |

`Column<T>`: `{ key, header, cell(row), align?: "right", primary?, mobile?, mobileLabel?, className? }`.
DataTable is a table from 640px and a two-line card below. `mobile` places a column in the
card: `"title"` (line 1, after the primary column), `"aside"` (right end of line 1), `"meta"`
(line 2, muted), `"trailing"` (right end of line 2, the amount or status) or `"hidden"`.
By default the last right-aligned column is trailing and the rest are meta. `mobileLabel` puts a
label before the value in the card (`true` for the header, or a shorter string). `className`
applies to the header cell too, so `"hidden lg:table-cell"` drops a minor column on tablets.

With `rowHref` the whole row is a link. Use one kind of link target per table: a row link, or
links inside cells, never both. A button in a row-link table needs `className="relative z-10"`.
Use `padding="none"` on the surrounding Card.

`ConfirmDialog` is controlled: keep `open` in state, set it false in both handlers.

## Formatters (`@/lib/format`)

`formatMoney(cents, { cents?: false })`, `formatMoneyCompact`, `formatNumber(n, decimals?)`,
`formatPercent(ratio)`, `formatDate` ("Nov 20, 2026"), `formatDateShort`, `formatMonth`,
`formatMonthShort`, `daysBetween(from, to)`, `addDays`, `formatDays`.

## Conventions

- **Today is `DEMO_TODAY` ("2026-11-20").** Never `new Date()` or `Math.random()` in app code.
- **Every count or total is a link** to its list: `jobsHref({ pm, type, stage, muni, month, sold, built, shingle })`, `productionHref(period)`, `orderHref(order)`,
  `/invoices/<id>/`, `/contractors/<id>/`, `/licensing/<id>/`, `/inventory/#inv-<itemId>`.
- **Colors are tokens only** (`globals.css` `@theme`): `wine`, `wine-dark`, `chart-replace`, `chart-repair`, `chart-ink`, `chart-line`,
  `gold`, `gold-deep`, `gold-soft`, `rose`, `rose-soft`, `blush`, `blush-deep`,
  `cream`, `ink`, `ink-soft`, `sage`, `sage-soft`, `champagne`. No hex in components.
  Text on light backgrounds: `gold-deep`, not `gold` (contrast).
- Headings are serif automatically (`h1` to `h3`); numbers in columns get the `tabular` class.
- Minimal decoration: no pills, rings or glows behind active items. Active = color and weight.
- Print: add `no-print` to screen-only elements. The banner, top bar, menu and footer already
  hide. `print-plain` strips a card's border and shadow.
- No horizontal page scroll at 390px. Internal links end with `/`.
- Copy: professional, plain, all fictional. Supplier is "Summit Supply Co.".
- Section agents own their route folder and `src/components/<section>/`. Do not edit shell,
  UI kit, store, provider or existing queries; ask in your report.

## Inventory & Material Costs (`src/components/inventory/*`, `src/components/materials/*`)

Two routes share one header (`InventoryHeader`, the title and two tab links): `/inventory/` (default
tab) and `/materials/` (material costs, the supplier price list). `/inventory/` reads query params
inside Suspense: `?filter=low|unpriced`, `?view=value`, `?category=<name>`, and `?panel=move&job=<id>`
to open Log a move for a job. `/inventory/reorder/` is the printable reorder sheet. Moves are
shown with `RecentMoves` (all) or `JobStockMoves` (one job, on the job page). Receiving an order is the
`ReceiveIntoStock` bar on the printed order page (`src/components/orders/`).

Stock is shelved only for items with an `inventory` row. `SPECIAL_ORDER_ITEM_IDS` in
`src/data/inventory.ts` lists the price-list items bought per job and never shelved; Smart Order lines
for them are skipped on receive. To add a move type or change how stock moves, change the trigger in
`db/schema.sql` and `signedQty` in `src/lib/inventory.ts` together, and extend the drift assertion in
`scripts/check-db.ts`.
