"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import { Logo } from "@/components/shell/Logo";
import { PageHeader } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { COMPANY } from "@/data/company";
import { DEMO_TODAY } from "@/data/types";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/db/DemoDbProvider";
import {
  getBuiltByMunicipality,
  getBuiltByShingle,
  getProductionSummary,
  getSoldBuiltByMonth,
  type PmProductionRow,
  type ProductionBreakdownRow,
} from "@/lib/db/queries";
import { formatDate, formatMoney, formatMoneyCompact, formatMonth, formatMonthShort, formatNumber, formatPercent } from "@/lib/format";
import { isPeriodKey, PERIOD_MONTHS, periodDisplayRange, periodLabel, periodMonths, periodRange, QUARTERS } from "@/lib/periods";
import { jobsHref, productionHref } from "@/lib/selectors";

const LINK = "text-wine hover:underline";
const TILE = "break-inside-avoid print:bg-white print:shadow-none";
const avgTicket = (cents: number, built: number) => (built ? formatMoney(Math.round(cents / built), { cents: false }) : "—");

function pmColumns(period: string): Column<PmProductionRow>[] {
  return [
    { key: "pm", header: "Project manager", primary: true, cell: (r) => <Link href={jobsHref({ pm: r.pmId })} className={LINK}>{r.name}</Link> },
    { key: "sold", header: "Sold", align: "right", mobile: "meta", mobileLabel: true, cell: (r) => <Link href={jobsHref({ pm: r.pmId, sold: period })} className={LINK}>{r.sold}</Link> },
    { key: "built", header: "Built", align: "right", mobile: "meta", mobileLabel: true, cell: (r) => <Link href={jobsHref({ pm: r.pmId, built: period })} className={LINK}>{r.built}</Link> },
    { key: "squares", header: "Squares built", align: "right", mobile: "hidden", className: "hidden md:table-cell", cell: (r) => formatNumber(r.squaresBuilt) },
    { key: "revenue", header: "Revenue built", align: "right", mobile: "trailing", cell: (r) => formatMoney(r.revenueBuiltCents, { cents: false }) },
    { key: "ticket", header: "Average ticket", align: "right", mobile: "hidden", className: "hidden lg:table-cell print:table-cell", cell: (r) => avgTicket(r.revenueBuiltCents, r.built) },
    { key: "split", header: "Replace / repair", align: "right", mobile: "meta", mobileLabel: "R/R", cell: (r) => `${r.builtReplace} / ${r.builtRepair}` },
  ];
}

function breakdownColumns(first: string, href: (r: ProductionBreakdownRow) => string): Column<ProductionBreakdownRow>[] {
  return [
    { key: "label", header: first, primary: true, cell: (r) => <Link href={href(r)} className={LINK}>{r.label}</Link> },
    { key: "count", header: "Roofs built", align: "right", mobile: "meta", mobileLabel: "Built", cell: (r) => r.count },
    { key: "squares", header: "Squares", align: "right", mobile: "trailing", mobileLabel: true, cell: (r) => formatNumber(r.squares) },
  ];
}

/**
 * Production summary for a period (?period=ytd, q1 to q4, or YYYY-MM): tiles,
 * sold vs built by month, a table per project manager and two breakdowns.
 * Reads the URL with useSearchParams, so it must be rendered inside <Suspense>.
 */
export function ProductionSummary() {
  const params = useSearchParams();
  const router = useRouter();
  const uid = useId();
  const raw = params.get("period");
  const period = isPeriodKey(raw) ? raw : "ytd";
  // `from`/`to` feed the queries (text comparison); `shown` is the same range in real calendar dates.
  const { from, to } = periodRange(period);
  const shown = periodDisplayRange(period);
  const label = periodLabel(period);
  const inPeriod = new Set(periodMonths(period));

  const rows = useQuery((db) => getProductionSummary(db, from, to), [from, to]);
  const monthly = useQuery(getSoldBuiltByMonth, []);
  const byShingle = useQuery((db) => getBuiltByShingle(db, from, to), [from, to]);
  const byMuni = useQuery((db) => getBuiltByMunicipality(db, from, to), [from, to]);

  const sum = (pick: (r: PmProductionRow) => number) => rows.reduce((a, r) => a + pick(r), 0);
  const sold = sum((r) => r.sold);
  const built = sum((r) => r.built);
  const squares = sum((r) => r.squaresBuilt);
  const revenue = sum((r) => r.revenueBuiltCents);
  const repairs = sum((r) => r.builtRepair);
  const replaces = sum((r) => r.builtReplace);

  const months = PERIOD_MONTHS.map((month) => monthly.find((m) => m.month === month) ?? { month, sold: 0, built: 0 });
  const max = Math.max(1, ...months.map((m) => Math.max(m.sold, m.built)));
  const pick = (key: string) => router.replace(productionHref(key), { scroll: false });
  const tab = (key: string) => cn("-mb-px inline-flex min-h-11 items-center border-b-2 text-sm", period === key ? "border-wine font-semibold text-wine" : "border-transparent text-ink-soft hover:text-wine");

  return (
    <div className="production-print">
      <div className="no-print">
        <PageHeader
          title="Production Summary"
          subtitle="Jobs sold and roofs built, by project manager and period. Every number opens the jobs behind it."
          actions={<Button onClick={() => window.print()}>Print summary</Button>}
        />
      </div>

      {/* Print-only letterhead: the period is part of the title. */}
      <header className="mb-6 hidden items-start justify-between gap-6 border-b border-blush-deep pb-5 print:flex">
        <Logo variant="compact" />
        <div className="text-right">
          {/* Not a heading: the page title above is the one h1, and this repeats it on paper. */}
          <div className="font-serif text-3xl font-semibold leading-none text-wine [font-variant-numeric:lining-nums]" data-testid="print-title">Production Summary: {label}</div>
          <p className="tabular mt-1.5 text-sm text-ink-soft">
            {formatDate(shown.from)} to {formatDate(shown.to)} · prepared {formatDate(DEMO_TODAY)} · {COMPANY.name}
          </p>
        </div>
      </header>

      <nav aria-label="Period" className="no-print -mt-2 mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-blush-deep">
        <ul className="flex gap-5 whitespace-nowrap sm:gap-7">
          <li>
            <Link href={productionHref("ytd")} replace scroll={false} aria-current={period === "ytd" ? "page" : undefined} className={tab("ytd")}>
              Year to date
            </Link>
          </li>
          {QUARTERS.map((q) => (
            <li key={q}>
              <Link href={productionHref(q)} replace scroll={false} aria-current={period === q ? "page" : undefined} className={tab(q)}>
                {q.toUpperCase()}
              </Link>
            </li>
          ))}
        </ul>
        <label htmlFor={`${uid}-month`} className="mb-2 flex items-center gap-2 text-sm text-ink-soft">
          Month
          <select
            id={`${uid}-month`}
            className={cn("h-10 rounded-lg border bg-cream px-2 text-sm text-ink", inPeriod.size === 1 ? "border-wine font-semibold text-wine" : "border-blush-deep")}
            value={inPeriod.size === 1 ? period : ""}
            onChange={(e) => pick(e.target.value || "ytd")}
          >
            <option value="">Any month</option>
            {months.map((m) => (
              <option key={m.month} value={m.month}>
                {formatMonth(m.month)} ({m.built} built)
              </option>
            ))}
          </select>
        </label>
      </nav>

      <div className="space-y-4 sm:space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 print:grid-cols-3">
          <StatTile label="Jobs sold" value={formatNumber(sold)} hint={`Sold in ${label.toLowerCase() === "year to date" ? "the year to date" : label}`} href={jobsHref({ sold: period })} className={TILE} />
          <StatTile label="Jobs built" value={formatNumber(built)} hint={`${replaces} replacements, ${repairs} repairs`} href={jobsHref({ built: period })} className={TILE} />
          <StatTile label="Squares built" value={formatNumber(squares)} hint="Replaced and repaired" href={jobsHref({ built: period })} className={TILE} />
          <StatTile label="Revenue built" value={formatMoneyCompact(revenue)} hint="Contract value of roofs built" href={jobsHref({ built: period })} className={TILE} />
          <StatTile label="Average ticket" value={avgTicket(revenue, built)} hint="Revenue built per roof" href={jobsHref({ built: period })} className={TILE} />
          <StatTile label="Repair share" value={built ? formatPercent(repairs / built) : "—"} hint={`${repairs} of ${built} roofs built`} href={jobsHref({ built: period, type: "repair" })} className={TILE} />
        </div>

        <Card
          title="Sold vs built by month"
          className="production-chart break-inside-avoid print:bg-white print:shadow-none"
          action={
            <span className="flex items-center gap-4 text-sm text-chart-ink">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-chart-replace" /> Sold
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-chart-repair" /> Built
              </span>
            </span>
          }
        >
          <ul className="flex h-44 items-stretch gap-1 border-b border-chart-line sm:h-52 sm:gap-3">
            {months.map((m) => (
              <li key={m.month} className={cn("min-w-0 flex-1", !inPeriod.has(m.month) && "opacity-35")}>
                <Link
                  href={productionHref(m.month)}
                  replace
                  scroll={false}
                  aria-label={`${formatMonth(m.month)}: ${m.sold} sold, ${m.built} built. Show this month.`}
                  className="group flex h-full items-end justify-center gap-0.5 sm:gap-1.5"
                >
                  {(["sold", "built"] as const).map((k) => (
                    <span key={k} className="flex h-full w-1/2 max-w-6 flex-col items-center justify-end">
                      <span className="tabular mb-1 text-[0.6rem] font-medium text-chart-ink sm:text-xs">{m[k]}</span>
                      <span
                        className={cn("block w-full rounded-t-[3px] transition-opacity group-hover:opacity-80", k === "sold" ? "bg-chart-replace" : "bg-chart-repair")}
                        style={{ height: `calc((100% - 1.5rem) * ${m[k] / max})` }}
                      />
                    </span>
                  ))}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mt-2 flex gap-1 sm:gap-3" aria-hidden="true">
            {months.map((m) => (
              <li key={m.month} className={cn("min-w-0 flex-1 text-center text-[0.65rem] text-chart-ink sm:text-xs", inPeriod.has(m.month) && "font-semibold text-wine")}>
                {formatMonthShort(m.month)}
              </li>
            ))}
          </ul>
          <p className="no-print mt-3 text-xs text-ink-soft">
            Select a month to see it on its own.{period !== "ytd" && ` Months outside ${label} are dimmed.`}
          </p>
        </Card>

        <Card padding="none" title={`By project manager, ${label}`} className="print-plain break-inside-avoid print:bg-white">
          <DataTable
            caption={`Production by project manager, ${label}`}
            columns={pmColumns(period)}
            rows={rows}
            rowKey={(r) => r.pmId}
            footer={{
              pm: "Total",
              sold: <Link href={jobsHref({ sold: period })} className={LINK}>{sold}</Link>,
              built: <Link href={jobsHref({ built: period })} className={LINK}>{built}</Link>,
              squares: formatNumber(squares),
              revenue: formatMoney(revenue, { cents: false }),
              ticket: avgTicket(revenue, built),
              split: `${replaces} / ${repairs}`,
            }}
          />
        </Card>

        <div className="grid gap-4 sm:gap-6 lg:grid-cols-2 print:grid-cols-2">
          <Card padding="none" title="Built by shingle line" className="print-plain break-inside-avoid print:bg-white">
            <DataTable
              caption={`Roofs built by shingle line, ${label}`}
              columns={breakdownColumns("Shingle line", (r) => jobsHref({ built: period, shingle: r.id }))}
              rows={byShingle}
              rowKey={(r) => r.id}
              empty={`No roofs were built in ${label}.`}
              className="pb-1"
            />
          </Card>
          <Card padding="none" title="Built by municipality" className="print-plain break-inside-avoid print:bg-white">
            <DataTable
              caption={`Roofs built by municipality, ${label}`}
              columns={breakdownColumns("Municipality", (r) => jobsHref({ built: period, muni: r.id }))}
              rows={byMuni}
              rowKey={(r) => r.id}
              empty={`No roofs were built in ${label}.`}
              className="pb-1"
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
