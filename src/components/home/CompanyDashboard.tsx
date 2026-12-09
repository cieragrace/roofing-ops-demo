"use client";

import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getCompanyStats, getPmProductionSummary } from "@/lib/db/queries";
import { formatNumber, formatPercent } from "@/lib/format";
import { jobsHref } from "@/lib/selectors";

const TILE = "rounded-xl border border-chart-line bg-blush p-4 sm:p-5";
const LABEL = "text-[0.68rem] font-medium uppercase tracking-[0.18em] text-gold-deep";

function Legend() {
  return (
    <ul className="flex items-center gap-3 text-xs text-chart-ink">
      <li>
        <Link href={jobsHref({ type: "replace" })} className="inline-flex min-h-10 items-center gap-2 rounded px-1 hover:text-wine">
          <span className="h-2.5 w-2.5 rounded-sm bg-chart-replace" aria-hidden="true" /> Replace
        </Link>
      </li>
      <li>
        <Link href={jobsHref({ type: "repair" })} className="inline-flex min-h-10 items-center gap-2 rounded px-1 hover:text-wine">
          <span className="h-2.5 w-2.5 rounded-sm bg-chart-repair" aria-hidden="true" /> Repair
        </Link>
      </li>
    </ul>
  );
}

/** Light cream panel at the top of the home page. Every bar and tile drills into /jobs. */
export function CompanyDashboard() {
  const rows = useQuery(getPmProductionSummary, []);
  const stats = useQuery(getCompanyStats, []);
  const max = Math.max(...rows.map((r) => Math.max(r.replace, r.repair)), 1);
  const replaceShare = stats.roofs ? stats.replace / stats.roofs : 0;
  const replacePct = formatPercent(replaceShare);
  const repairPct = formatPercent(1 - replaceShare);

  return (
    <section
      aria-labelledby="dashboard-title"
      className="rounded-2xl border border-chart-line bg-cream p-4 text-ink shadow-card sm:p-6 lg:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className={LABEL}>Year to date</p>
          <h1 id="dashboard-title" className="mt-1 text-[2rem] font-semibold leading-none tracking-tight text-wine sm:text-[2.5rem]">
            Company Dashboard
          </h1>
        </div>
        <Legend />
      </div>

      {/* Chart with two quick actions. Under 1024px the buttons sit side by side above the chart;
          from 1024px they stack in a narrow column to its right. */}
      <div className="mt-5 grid gap-x-8 gap-y-5 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_11.5rem]">
        <div className="grid grid-cols-2 gap-3 lg:order-2 lg:grid-cols-1 lg:content-start lg:pt-8">
          <ButtonLink href="/production/" variant="secondary">
            Production
          </ButtonLink>
          <ButtonLink href="/orders/new/">New Smart Order</ButtonLink>
        </div>
        <div className="min-w-0 lg:order-1">
          <h2 className="font-sans text-sm font-medium text-chart-ink">Jobs by project manager</h2>

          {/* Columns, 640px and up */}
          <div className="mt-3 hidden grid-cols-8 gap-2 sm:grid lg:gap-4">
            {rows.map((r) => (
              <div key={r.pmId} className="min-w-0">
                <div className="flex h-52 items-end justify-center gap-1.5 border-b border-chart-line lg:h-60 lg:gap-2">
                  {(["replace", "repair"] as const).map((type) => (
                    <Link
                      key={type}
                      href={jobsHref({ pm: r.pmId, type })}
                      aria-label={`${r.name}: ${r[type]} ${type === "replace" ? "replacements" : "repairs"}`}
                      className="group flex h-full w-7 flex-col items-center justify-end rounded-t md:w-9 lg:w-11"
                    >
                      <span className="tabular mb-1 text-sm font-medium text-chart-ink">{r[type]}</span>
                      <span
                        className={`block w-full rounded-t-[3px] transition-opacity group-hover:opacity-80 ${type === "replace" ? "bg-chart-replace" : "bg-chart-repair"}`}
                        style={{ height: `calc((100% - 1.75rem) * ${r[type] / max})` }}
                      />
                    </Link>
                  ))}
                </div>
                <Link
                  href={jobsHref({ pm: r.pmId })}
                  className="-mb-2.5 mt-0 block truncate rounded py-2.5 text-center text-xs text-chart-ink hover:text-wine hover:underline md:text-sm"
                >
                  {r.firstName}
                </Link>
              </div>
            ))}
          </div>

          {/* Rows, under 640px: same data, bars run sideways so labels stay readable */}
          <ul className="mt-3 space-y-2.5 sm:hidden">
            {rows.map((r) => (
              <li key={r.pmId} className="grid grid-cols-[4.75rem_1fr] items-center gap-x-3">
                <Link href={jobsHref({ pm: r.pmId })} className="truncate rounded text-sm text-chart-ink">
                  {r.firstName}
                </Link>
                <div className="border-l border-chart-line">
                  {(["replace", "repair"] as const).map((type) => (
                    <Link
                      key={type}
                      href={jobsHref({ pm: r.pmId, type })}
                      aria-label={`${r.name}: ${r[type]} ${type === "replace" ? "replacements" : "repairs"}`}
                      className="flex h-5 items-center gap-2"
                    >
                      <span
                        className={`block h-3 rounded-r-[3px] ${type === "replace" ? "bg-chart-replace" : "bg-chart-repair"}`}
                        style={{ width: `calc((100% - 1.75rem) * ${r[type] / max})` }}
                      />
                      <span className="tabular text-xs font-medium text-chart-ink">{r[type]}</span>
                    </Link>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 md:grid-cols-4 lg:gap-4">
        <StatTile
          tone="tint"
          label="Total roofs"
          value={formatNumber(stats.roofs)}
          hint={`Across ${stats.pmCount} project managers`}
          href={jobsHref()}
        />
        <StatTile
          tone="tint"
          label="Total squares"
          value={formatNumber(stats.squares)}
          hint="Replaced and repaired"
          href={jobsHref()}
        />
        <div className={`${TILE} col-span-2 md:col-span-1`}>
          <p className={LABEL}>Replace vs repair</p>
          <div className="mt-3 flex h-3 overflow-hidden rounded-sm">
            <Link
              href={jobsHref({ type: "replace" })}
              aria-label={`${stats.replace} replacements, ${replacePct} of jobs`}
              className="block bg-chart-replace hover:opacity-80"
              style={{ width: replacePct }}
            />
            <Link
              href={jobsHref({ type: "repair" })}
              aria-label={`${stats.repair} repairs, ${repairPct} of jobs`}
              className="block flex-1 bg-chart-repair hover:opacity-80"
            />
          </div>
          <div className="mt-3 flex justify-between gap-3 text-sm">
            <Link href={jobsHref({ type: "replace" })} className="rounded text-chart-ink hover:text-wine">
              <span className="tabular font-serif text-2xl font-semibold leading-none text-wine">{replacePct}</span> replace
            </Link>
            <Link href={jobsHref({ type: "repair" })} className="rounded text-right text-chart-ink hover:text-wine">
              <span className="tabular font-serif text-2xl font-semibold leading-none text-wine">{repairPct}</span> repair
            </Link>
          </div>
        </div>
        <StatTile
          tone="tint"
          label="Repairs"
          value={formatNumber(stats.repair)}
          hint={`${stats.replace} replacements`}
          href={jobsHref({ type: "repair" })}
          className="col-span-2 md:col-span-1"
        />
      </div>
    </section>
  );
}
