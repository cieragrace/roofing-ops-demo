# Roofing Operations Demo

A clickable operations portal for a roofing company: bids, accounts payable, contractors, materials, permits and reporting, running on a real SQL database inside the browser.

**Live demo:** [cgc-roofing-ops-demo.vercel.app](https://cgc-roofing-ops-demo.vercel.app)

> **This is a demo, not the product.** It is a partial, clean-room rebuild of a full production operations platform I built for a roofing company. It shows a portion of that app's screens and workflows on fictional data, so the real company's information stays private.

![Company dashboard and section tiles](docs/screens/home-1440.png)

## About this demo

**Based on a full production app.** I built and run an operations platform that a roofing company uses every day across every department: estimating, purchasing and material ordering, production, accounting (accounts payable and contractor payroll), contractor compliance, permits and licensing, reporting, and user administration. I also manage those departments.

**This repository is only a portion of that build.** It recreates a selection of the real app's screens and flows so they can be shown publicly. The full app also includes things this demo leaves out, such as:

- sign-in with role-based access for office staff, sales and outside contractors
- a contractor portal for submitting invoices and accepting work
- sync with the company's job-management system through its API
- supplier invoice intake and material cost tracking against actual invoices
- email notifications
- a hosted production database with migrations

**Clean room, fictional data.** No code, data, names, prices, addresses or integrations were copied from the production app. Every person, company, address, license number and dollar amount here is invented, and there are no logins or outside API calls. The data is a small SQLite database that runs in your browser: click anything, mark invoices paid, save orders, log stock moves. Nothing is saved, and a refresh resets the demo.

## The problem

A roofing company runs on a dozen daily questions. What did we bid, and what does it cost us? Which contractor invoices are due this week? Where is each job stuck? Is our license current in the city we are about to build in? Which roofs still need an inspection?

Those answers usually live in spreadsheets, inboxes and one person's memory. This portal puts them in one place, and every number on a dashboard opens the list behind it.

## Features

| Section | What it does |
|---|---|
| **Dashboard** | Replacements and repairs per project manager, with totals. Every bar and tile drills into the matching job list. |
| **Estimating** | Working replacement and repair bid calculators priced from the supplier list. Live line items, overhead and tax, and a printable bid. |
| **Smart Order** | Roof measurements in, priced supplier material order out. Quantity rules run live, any quantity can be typed over, and the saved order prints as a material order form. |
| **AP / Payroll** | Open invoices by contractor with aging buckets, and what is payable for each pay week. Mark Paid updates every total in the app. |
| **Contractors** | Paid and due per contractor, invoice history, and a printed-style invoice page with print CSS. Each contractor page also shows required compliance documents (W-9, insurance, workers' comp, agreement, license) with expiring, expired and missing ones flagged, and Mark received updates the list and a compliance report. |
| **Inventory & Material Costs** | Warehouse stock with moves to and from jobs, count adjustments, stock value and a printable reorder sheet, plus the supplier material costs. A delivered Smart Order is received straight into stock. |
| **Production** | Jobs sold and roofs built for the year to date, a quarter or a month, per project manager, with a printable summary. |
| **GM Tracker** | Jobs in each stage from sold to closed, average days in stage, and a project manager by stage matrix. |
| **Licensing, Permits & Codes** | License status per municipality, code notes, permit steps, required inspections and the inspection log. |
| **Reports** | Production by month, PM performance, contractor payouts and a permit audit that finds jobs with a missing permit or inspection. |
| **Users & Permissions** | A role and permission matrix with working toggles and an effective-permissions view. |

<table>
  <tr>
    <td width="28%"><img src="docs/screens/home-390.png" alt="Dashboard on a phone"></td>
    <td><img src="docs/screens/estimating-1440.png" alt="Replacement bid calculator"><br><br><img src="docs/screens/invoice-1440.png" alt="Contractor invoice, printed-page layout"></td>
  </tr>
</table>

More screenshots at 390, 768 and 1440 pixels are in [`docs/screens/`](docs/screens).

## Tech stack

- **Next.js 16** (App Router) with **static export**, **React 19**, **TypeScript** in strict mode
- **Tailwind CSS 4** with a small token-based theme
- **SQLite in the browser** through [sql.js](https://sql.js.org) (WebAssembly)
- Charts are hand-written SVG and CSS. There is no chart or component library.

## Key decisions

- **A real database with no server.** The app ships a SQLite file of about 170 KB and opens it in memory with sql.js. Every screen runs real SQL (joins, window functions, views), yet the whole thing hosts for free as static files.
- **Parameterized queries only.** All reads and writes live in one typed module, [`src/lib/db/queries.ts`](src/lib/db/queries.ts), and every value is a bound parameter. Components never build SQL and never read the seed arrays.
- **Schema first.** [`db/schema.sql`](db/schema.sql) defines 28 tables with foreign keys and CHECK constraints (for example, an invoice is paid exactly when it has a paid date).
- **Seed to database as a build step.** `scripts/build-db.ts` turns the TypeScript seed data into `public/demo.db` before every `dev` and `build`, then runs foreign-key and integrity checks. The seed uses a fixed-seed generator and a fixed "today", so every build produces the same data.
- **Refresh resets, by design.** Mark Paid, the permission toggles, saved material orders and stock moves write to the in-memory copy only. There is no localStorage and no reset button to maintain.
- **Money is integer cents.** Amounts are stored, summed and compared as integers and formatted only at the edge.
- **Static export.** Dynamic routes are generated from the seed at build time. Deep links load the database on their own.
- **One table component, two layouts.** Tables become two-line cards below 640 pixels, so nothing scrolls sideways on a phone.

## Smart Order

Ordering materials for a roof is arithmetic that is easy to get wrong by one bundle. The Smart Order form does it from the roof take-off and shows its work beside every line.

![Smart Order form](docs/screens/smart-order-form-1440.png)

**The flow.** Start from the dashboard, the Smart Order section or a job page. Picking a job fills in its address, squares, shingle line and measurements. The form then runs in fill-out order: job, materials, accessories, measurements, specifications, delivery and notes. The priced order updates beside it. Save stores the order in the session database and opens the printed material order form.

**The rules** live in one pure module, [`src/lib/smart-order.ts`](src/lib/smart-order.ts), shared by the form, the seed data and the checks:

| Line | Rule |
|---|---|
| Shingles | Squares plus waste by pitch (10% up to 6/12, 12% for 7/12 to 9/12, 15% from 10/12), times bundles per square, rounded up to whole bundles. 32.1 squares is 97 bundles. A result within 0.01 of a whole square orders that whole square. |
| Starter | Eaves plus rakes, 105 linear feet per bundle, rounded up |
| Ridge cap | Ridges plus hips, 25 linear feet per bundle, rounded up |
| Ice and water | Two courses along the eaves plus the valleys, 66 linear feet per roll, rounded up |
| Underlayment | One roll per 10 squares. Synthetic by default; switches to the high-pitch product at 7/12 and steeper |
| Drip edge | Eaves plus rakes in 10 foot pieces, rounded up, in the chosen color |
| Step flashing | 70 linear feet per bundle, rounded up |
| Nails | One box of coil nails per 16 squares, one pail of cap nails per 20 squares |
| Pipe boots, vents, decking | As entered |

Totals are the materials subtotal, sales tax on materials and a flat delivery fee when the supplier delivers, all in integer cents. Any quantity can be typed over; the line is marked as edited and can be reset to the calculated number.

**Printing.** Each saved order is a white letter page for the supplier: ship-to and delivery details, materials grouped the way a yard pulls them (shingles, underlayment, metals, vents, nails), totals, notes for the yard and a crew block with the roof measurements. The four sample orders are static pages (`/orders/7001/`). Orders saved in the session have ids that do not exist at build time, so they open through one query-string page (`/orders/view/?id=`).

`npm run db:check` asserts the rounding edge cases, the steep-pitch switch, the totals and the save.

## Inventory & Material Costs

The section has two tabs. **Material costs** (`/materials/`) is the supplier price list. **Inventory** (`/inventory/`) is the warehouse: what is on the shelf, what moved, and what it is worth. The home tile and the menu link to either one directly.

![Inventory tab](docs/screens/inventory-1440.png)

**The flow follows the life of a material.**

1. **Purchasing.** The reorder sheet lists every item at or below its reorder point, never the ones marked do not reorder, with a suggested quantity (restock to twice the reorder point) and an estimated cost. Unpriced items are flagged and left out of the estimate. It prints as a white page, and a link starts a Smart Order.
2. **Receive.** On a Smart Order, **Mark delivered, receive into stock** writes a `receive` move for the order's stocked lines, raises on hand and sets the order to Delivered. It can only happen once: the button turns into a disabled "Received into stock", and a unique index on the move's order id backs that up in the database. Items bought per job and never shelved (special order) are skipped and listed.
3. **Pull to a job.** **Log a move** takes a direction (warehouse to job, or job to warehouse), a searchable job, and one or more items with whole-number steppers. A pull cannot be larger than the stock on hand. The move appears in Recent moves and under **Materials pulled from stock** on the job page, and a job page has a Pull from stock shortcut.
4. **Recount.** **Count adjustment** takes the counted quantity, shows the difference from the system, and saves it as an `adjustment` move that also stamps the count date.

Summary tiles (items, low stock, stock value, unpriced items) each filter the list. **Stock value** shows quantity and dollars per category with a total, flags categories that have unpriced items so nobody reads an understated total as complete, and each row opens that category's stock.

**How it is stored.** `inventory` keeps an opening count and a maintained `on_hand`. `inventory_moves` and `inventory_move_lines` hold the history, and a trigger applies every inserted line to `on_hand` (a pull subtracts; the other types add, and an adjustment line is a signed difference). The CHECK on `on_hand` makes an overdraw fail in the database, not just in the form. `npm run db:check` asserts that on hand equals opening plus moves for every item after every flow, the effect of each move type, receive idempotency and the low-stock query.

## Built with AI agents

I built this with coding agents and treated them like a small team.

1. **A written brief.** [`docs/BRIEF.md`](docs/BRIEF.md) sets the scope, hard rules, theme and git conventions that every agent reads first.
2. **A foundation agent** built the schema, seed data, query layer, shell and UI kit, then wrote [`docs/FOUNDATION.md`](docs/FOUNDATION.md) as the contract for the next step.
3. **Three section agents worked in parallel**, each on its own branch and git worktree, each owning only its routes and components.
4. **Branches were merged with `--no-ff`**, so the history reads as reviewed units of work.
5. **A QA and review agent** crawled every link in the static build, checked each route at three widths, tested the interactions and fixed what it found.

My part was the product direction, the visual design and the review gates between steps: what to build, what good looks like, and what was not good enough to merge. The `Co-Authored-By` trailer on each commit names the model that wrote it.

## Run it

```bash
npm install
npm run dev        # builds demo.db, then starts http://localhost:3000
npm run build      # static export to out/
npm run db:check   # smoke test: every query and write, run in Node
npm run lint
```

`npm start` serves the exported `out/` folder.

## Project structure

```
db/schema.sql            SQLite schema: tables, constraints, indexes, triggers, two views
scripts/
  build-db.ts            schema + seed -> public/demo.db
  check-db.ts            query-layer smoke test
src/
  app/                   routes (App Router); dynamic routes use generateStaticParams
  components/
    shell/               banner, top bar, slide-in menu, page header, logo
    ui/                  Card, StatTile, Button, Badge, DataTable, ConfirmDialog
    <section>/           one folder per section
  data/                  fictional seed data and shared types
  lib/db/                sql.js provider, useQuery hook, typed queries
  lib/                   formatters, row-level helpers, Smart Order rules, report periods
  store/                 the in-session write actions
docs/                    build brief, foundation notes, screenshots
```
