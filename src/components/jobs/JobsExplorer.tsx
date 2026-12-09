"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import { JOB_TYPE_LABELS, STAGES, STAGE_LABELS } from "@/data/types";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getJobs, getMunicipalities, getPms, getPriceList, type JobFilter, type JobRow } from "@/lib/db/queries";
import { formatDateShort, formatMoney, formatMonth, formatNumber } from "@/lib/format";
import { isPeriodKey, periodLabel } from "@/lib/periods";
import { isJobType, isMonthKey, isStage, jobsHref } from "@/lib/selectors";

const columns: Column<JobRow>[] = [
  {
    key: "job",
    header: "Job",
    primary: true,
    cell: (j) => (
      <>
        {j.number} <span className="font-normal text-ink">· {j.customer}</span>
      </>
    ),
  },
  {
    key: "stage",
    header: "Stage",
    className: "whitespace-nowrap",
    cell: (j) => (
      <>
        {STAGE_LABELS[j.stage]}
        <span className="hidden lg:inline"> · {formatDateShort(j.stageDates[j.stage])}</span>
      </>
    ),
  },
  { key: "address", header: "Address", cell: (j) => `${j.address}, ${j.town}` },
  { key: "pm", header: "PM", mobile: "hidden", className: "hidden lg:table-cell", cell: (j) => j.pmName },
  { key: "type", header: "Type", mobile: "aside", cell: (j) => <StatusBadge status={j.type} /> },
  { key: "squares", header: "Squares", align: "right", mobile: "hidden", className: "hidden lg:table-cell", cell: (j) => formatNumber(j.squares) },
  { key: "contract", header: "Contract", align: "right", cell: (j) => formatMoney(j.contractCents, { cents: false }) },
];

const LABEL = "text-xs font-medium uppercase tracking-[0.14em] text-ink-soft";
const SELECT = "mt-1 block h-11 w-full rounded-lg border border-blush-deep bg-cream px-3 text-[0.95rem] font-normal normal-case tracking-normal text-ink";

/**
 * Job list filtered by ?pm= &type= &stage= &muni= &month=YYYY-MM (month built),
 * plus the report drill-downs ?sold= and ?built= (a period key) and ?shingle=.
 * Reads the URL with useSearchParams, so it must be rendered inside <Suspense>.
 */
export function JobsExplorer() {
  const params = useSearchParams();
  const router = useRouter();
  const uid = useId();

  const pms = useQuery(getPms, []);
  const munis = useQuery(getMunicipalities, []);

  const pm = params.get("pm");
  const type = params.get("type");
  const stage = params.get("stage");
  const muni = params.get("muni");
  const month = params.get("month");
  const sold = params.get("sold");
  const built = params.get("built");
  const shingle = params.get("shingle");
  const shingleName = useQuery((db) => getPriceList(db).find((p) => p.id === shingle)?.name ?? null, [shingle]);
  const filter: JobFilter = {
    pm: pm && pms.some((p) => p.id === pm) ? pm : null,
    type: isJobType(type) ? type : null,
    stage: isStage(stage) ? stage : null,
    muni: muni && munis.some((m) => m.id === muni) ? muni : null,
    month: isMonthKey(month) ? month : null,
    sold: isPeriodKey(sold) ? sold : null,
    built: isPeriodKey(built) ? built : null,
    shingle: shingleName ? shingle : null,
  };
  const rows = useQuery(
    (db) => getJobs(db, filter),
    [filter.pm, filter.type, filter.stage, filter.muni, filter.month, filter.sold, filter.built, filter.shingle],
  );
  const filtered = Object.values(filter).some(Boolean);
  const squares = rows.reduce((a, j) => a + j.squares, 0);
  const contract = rows.reduce((a, j) => a + j.contractCents, 0);

  const update = (key: keyof JobFilter, value: string) => {
    router.replace(jobsHref({ ...filter, [key]: value || null }), { scroll: false });
  };

  return (
    <>
      <Card padding="sm" className="mb-4">
        <form className="grid grid-cols-2 gap-3 lg:grid-cols-4" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor={`${uid}-pm`} className={LABEL}>
            Project manager
            <select id={`${uid}-pm`} className={SELECT} value={filter.pm ?? ""} onChange={(e) => update("pm", e.target.value)}>
              <option value="">All</option>
              {pms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor={`${uid}-type`} className={LABEL}>
            Type
            <select id={`${uid}-type`} className={SELECT} value={filter.type ?? ""} onChange={(e) => update("type", e.target.value)}>
              <option value="">All</option>
              <option value="replace">{JOB_TYPE_LABELS.replace}</option>
              <option value="repair">{JOB_TYPE_LABELS.repair}</option>
            </select>
          </label>
          <label htmlFor={`${uid}-stage`} className={LABEL}>
            Stage
            <select id={`${uid}-stage`} className={SELECT} value={filter.stage ?? ""} onChange={(e) => update("stage", e.target.value)}>
              <option value="">All</option>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor={`${uid}-muni`} className={LABEL}>
            Municipality
            <select id={`${uid}-muni`} className={SELECT} value={filter.muni ?? ""} onChange={(e) => update("muni", e.target.value)}>
              <option value="">All</option>
              {munis.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        </form>
      </Card>

      <p className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 px-1 text-sm text-ink-soft" aria-live="polite">
        <span>
          <strong className="font-semibold text-ink">{formatNumber(rows.length)}</strong> {rows.length === 1 ? "job" : "jobs"}
          {" · "}
          <strong className="font-semibold text-ink">{formatNumber(squares)}</strong> squares
          {" · "}
          <strong className="font-semibold text-ink">{formatMoney(contract, { cents: false })}</strong> contracted
        </span>
        {filter.month && <span>Built in {formatMonth(filter.month)}</span>}
        {filter.sold && <span data-testid="filter-sold">Sold: {periodLabel(filter.sold)}</span>}
        {filter.built && <span data-testid="filter-built">Built: {periodLabel(filter.built)}</span>}
        {filter.shingle && <span>{shingleName}</span>}
        {filtered && (
          <Link href="/jobs/" replace scroll={false} className="-my-2 inline-flex min-h-10 items-center px-1 font-medium text-wine hover:underline">
            Clear filters
          </Link>
        )}
      </p>

      <Card padding="none">
        <DataTable
          caption="Jobs"
          columns={columns}
          rows={rows}
          rowKey={(j) => j.id}
          rowHref={(j) => `/jobs/${j.id}/`}
          empty="No jobs match these filters."
          className="py-1"
        />
      </Card>
    </>
  );
}
