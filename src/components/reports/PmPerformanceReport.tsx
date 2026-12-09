"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getPmProductionSummary, type PmSummary } from "@/lib/db/queries";
import { formatMoney, formatMoneyCompact, formatNumber, formatPercent } from "@/lib/format";
import { jobsHref } from "@/lib/selectors";

const LINK = "text-wine hover:underline";
const avg = (p: Pick<PmSummary, "contractCents" | "total">) => (p.total ? Math.round(p.contractCents / p.total) : 0);

const columns: Column<PmSummary>[] = [
  {
    key: "pm",
    header: "Project manager",
    primary: true,
    cell: (p) => (
      <Link href={jobsHref({ pm: p.pmId })} className={LINK}>
        {p.name}
      </Link>
    ),
  },
  {
    key: "jobs",
    header: "Jobs",
    align: "right",
    cell: (p) => p.total,
  },
  { key: "squares", header: "Squares", align: "right", mobile: "hidden", cell: (p) => formatNumber(p.squares) },
  { key: "avg", header: "Avg contract", align: "right", mobile: "trailing", mobileLabel: "Avg", cell: (p) => formatMoney(avg(p), { cents: false }) },
  {
    key: "repair",
    header: "Repair share",
    align: "right",
    mobile: "meta",
    mobileLabel: "Repairs",
    cell: (p) => (
      <Link href={jobsHref({ pm: p.pmId, type: "repair" })} className={LINK}>
        {formatPercent(p.total ? p.repair / p.total : 0)} <span className="text-ink-soft">({p.repair})</span>
      </Link>
    ),
  },
];

export function PmPerformanceReport() {
  const pms = useQuery(getPmProductionSummary, []);
  const total = pms.reduce((a, p) => a + p.total, 0);
  const squares = pms.reduce((a, p) => a + p.squares, 0);
  const contract = pms.reduce((a, p) => a + p.contractCents, 0);
  const repair = pms.reduce((a, p) => a + p.repair, 0);
  const leader = pms.reduce((b, p) => (p.contractCents > b.contractCents ? p : b), pms[0]);
  const maxContract = Math.max(1, ...pms.map((p) => p.contractCents));

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
        <StatTile label="Jobs" value={total} hint={`${pms.length} project managers`} href={jobsHref()} />
        <StatTile label="Squares" value={formatNumber(squares)} hint="Across all jobs" href={jobsHref({ type: "replace" })} />
        <StatTile label="Avg contract" value={formatMoneyCompact(total ? Math.round(contract / total) : 0)} hint="Per job" href={jobsHref()} />
        <StatTile label="Repair share" value={formatPercent(total ? repair / total : 0)} hint={`${repair} repairs`} href={jobsHref({ type: "repair" })} />
      </div>

      <Card padding="none" title="By project manager" action={<span className="text-sm text-ink-soft">Select a name or repair share to list the jobs</span>}>
        <DataTable
          caption="PM performance"
          columns={columns}
          rows={pms}
          rowKey={(p) => p.pmId}
          footer={{
            pm: "All project managers",
            jobs: total,
            squares: formatNumber(squares),
            avg: formatMoney(total ? Math.round(contract / total) : 0, { cents: false }),
            repair: formatPercent(total ? repair / total : 0),
          }}
        />
      </Card>

      <Card title="Contract value by project manager" action={leader && <span className="text-sm text-ink-soft">Highest: {leader.name}</span>}>
        <ul className="space-y-3">
          {[...pms]
            .sort((a, b) => b.contractCents - a.contractCents)
            .map((p) => (
              <li key={p.pmId}>
                <Link href={jobsHref({ pm: p.pmId })} className="group grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[8rem_1fr_auto]">
                  <span className="truncate font-medium text-ink group-hover:text-wine">{p.firstName}</span>
                  <span className="h-2.5 rounded-sm bg-blush-deep/60">
                    <span className="block h-full rounded-sm bg-chart-replace" style={{ width: `${(p.contractCents / maxContract) * 100}%` }} />
                  </span>
                  <span className="tabular w-16 text-right text-ink-soft">{formatMoneyCompact(p.contractCents)}</span>
                </Link>
              </li>
            ))}
        </ul>
      </Card>
    </div>
  );
}
