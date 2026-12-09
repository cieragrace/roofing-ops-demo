"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getProductionByMonth, type MonthProduction } from "@/lib/db/queries";
import { formatMoney, formatMoneyCompact, formatMonth, formatMonthShort, formatNumber } from "@/lib/format";
import { jobsHref } from "@/lib/selectors";

const LINK = "text-wine hover:underline";

const columns: Column<MonthProduction>[] = [
  {
    key: "month",
    header: "Month",
    primary: true,
    cell: (m) => (
      <Link href={jobsHref({ month: m.month })} className={LINK}>
        {formatMonth(m.month)}
      </Link>
    ),
  },
  {
    key: "replace",
    header: "Replacements",
    align: "right",
    mobileLabel: "Replace",
    cell: (m) => (
      <Link href={jobsHref({ month: m.month, type: "replace" })} className={LINK}>
        {m.replace}
      </Link>
    ),
  },
  {
    key: "repair",
    header: "Repairs",
    align: "right",
    mobileLabel: "Repair",
    cell: (m) => (
      <Link href={jobsHref({ month: m.month, type: "repair" })} className={LINK}>
        {m.repair}
      </Link>
    ),
  },
  { key: "squares", header: "Squares", align: "right", mobile: "hidden", cell: (m) => formatNumber(m.squares) },
  { key: "contract", header: "Contract value", align: "right", cell: (m) => formatMoney(m.contractCents, { cents: false }) },
];

export function ProductionReport() {
  const months = useQuery(getProductionByMonth, []);
  const max = Math.max(1, ...months.map((m) => m.replace + m.repair));
  const roofs = months.reduce((a, m) => a + m.replace + m.repair, 0);
  const squares = months.reduce((a, m) => a + m.squares, 0);
  const contract = months.reduce((a, m) => a + m.contractCents, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile label="Roofs built" value={roofs} hint="All months, select to list" href={jobsHref()} />
        <StatTile label="Squares built" value={formatNumber(squares)} hint="Replaced and repaired" href={jobsHref()} />
        <StatTile label="Contract value" value={formatMoneyCompact(contract)} hint="Jobs built to date" href={jobsHref()} />
      </div>

      <Card
        title="Roofs built per month"
        action={
          <span className="flex items-center gap-4 text-sm text-ink-soft">
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-chart-replace" /> Replace
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-chart-repair" /> Repair
            </span>
          </span>
        }
      >
        <ul className="flex h-60 items-stretch gap-1 border-b border-blush-deep sm:h-72 sm:gap-3">
          {months.map((m) => {
            const total = m.replace + m.repair;
            return (
              <li key={m.month} className="min-w-0 flex-1">
                <Link
                  href={jobsHref({ month: m.month })}
                  aria-label={`${formatMonth(m.month)}: ${m.replace} replacements and ${m.repair} repairs`}
                  className="group flex h-full flex-col items-center justify-end"
                >
                  <span className="tabular mb-1 text-xs font-medium text-ink group-hover:text-wine sm:text-sm">{total}</span>
                  <span
                    className="flex w-full max-w-14 flex-col justify-end overflow-hidden rounded-t-sm opacity-95 group-hover:opacity-100"
                    style={{ height: `${(total / max) * 84}%` }}
                  >
                    <span className="bg-chart-repair" style={{ flexGrow: m.repair }} />
                    <span className="bg-chart-replace" style={{ flexGrow: m.replace }} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <ul className="mt-2 flex gap-1 sm:gap-3" aria-hidden="true">
          {months.map((m) => (
            <li key={m.month} className="min-w-0 flex-1 text-center text-[0.65rem] text-ink-soft sm:text-xs">
              {formatMonthShort(m.month)}
            </li>
          ))}
        </ul>
      </Card>

      <Card padding="none" title="By month">
        <DataTable
          caption="Production by month"
          columns={columns}
          rows={[...months].reverse()}
          rowKey={(m) => m.month}
          footer={{
            month: "Total",
            replace: months.reduce((a, m) => a + m.replace, 0),
            repair: months.reduce((a, m) => a + m.repair, 0),
            squares: formatNumber(squares),
            contract: formatMoney(contract, { cents: false }),
          }}
        />
      </Card>
    </div>
  );
}
