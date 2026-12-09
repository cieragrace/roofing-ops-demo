# Roofing Operations Demo

A clickable operations portal for a roofing company: bids, accounts payable, contractors, materials, permits and reporting, running on a real SQL database inside the browser.

**Live demo:** [cgc-roofing-ops-demo.vercel.app](https://cgc-roofing-ops-demo.vercel.app)

![Company dashboard and section tiles](docs/screens/home-1440.png)

## Demo data

This is a clean-room demo of a production operations portal I built for a roofing company. The real app pulls from a confidential API. Nothing from it is reused here: every person, company, address, license number and dollar amount in this repository is fictional, and there are no logins.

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
| **Materials & Pricing** | Supplier price list linked to inventory, with reorder points and low-stock flags. |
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

- **A real database with no server.** The app ships a 152 KB SQLite file and opens it in memory with sql.js. Every screen runs real SQL (joins, window functions, views), yet the whole thing hosts for free as static files.
- **Parameterized queries only.** All reads and writes live in one typed module, [`src/lib/db/queries.ts`](src/lib/db/queries.ts), and every value is a bound parameter. Components never build SQL and never read the seed arrays.
- **Schema first.** [`db/schema.sql`](db/schema.sql) defines 24 tables with foreign keys and CHECK constraints (for example, an invoice is paid exactly when it has a paid date).
- **Seed to database as a build step.** `scripts/build-db.ts` turns the TypeScript seed data into `public/demo.db` before every `dev` and `build`, then runs foreign-key and integrity checks. The seed uses a fixed-seed generator and a fixed "today", so every build produces the same data.
- **Refresh resets, by design.** Mark Paid, the permission toggles and saved material orders write to the in-memory copy only. There is no localStorage and no reset button to maintain.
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
db/schema.sql            SQLite schema: tables, constraints, indexes, one view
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
