"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { STAGE_LABELS, type Stage } from "@/data/types";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getJobs, getPmStageMatrix, getPms, getStageSummary, type JobRow } from "@/lib/db/queries";
import { cn } from "@/lib/cn";
import { formatDays, formatMoney, formatNumber } from "@/lib/format";
import { jobsHref } from "@/lib/selectors";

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
  { key: "stage", header: "Stage", cell: (j) => STAGE_LABELS[j.stage] },
  { key: "address", header: "Address", cell: (j) => `${j.address}, ${j.town}` },
  { key: "pm", header: "PM", mobile: "hidden", className: "hidden lg:table-cell", cell: (j) => j.pmName },
  { key: "type", header: "Type", mobile: "aside", cell: (j) => <StatusBadge status={j.type} /> },
  { key: "contract", header: "Contract", align: "right", cell: (j) => formatMoney(j.contractCents, { cents: false }) },
];

const LIMIT = 12;
const PICK = "transition-colors";

export function GmTracker() {
  const [pm, setPm] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [showAll, setShowAll] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const pms = useQuery(getPms, []);
  const stages = useQuery((db) => getStageSummary(db, pm), [pm]);
  const matrix = useQuery(getPmStageMatrix, []);
  const jobs = useQuery((db) => getJobs(db, { pm, stage }), [pm, stage]);

  const cell = (pmId: string, s: Stage) => matrix.find((c) => c.pmId === pmId && c.stage === s);
  const pmName = pms.find((p) => p.id === pm)?.name;
  const total = stages.reduce((a, s) => a + s.count, 0);

  const pick = (nextPm: string | null, nextStage: Stage | null) => {
    setPm(nextPm);
    setStage(nextStage);
    setShowAll(false);
    requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const heading = [stage ? STAGE_LABELS[stage] : "All stages", pmName ?? "All project managers"].join(" · ");

  return (
    <>
      <Card
        title="Pipeline by stage"
        className="mb-6"
        action={<span className="text-sm text-ink-soft">{pmName ? `${pmName}: ` : ""}{formatNumber(total)} jobs</span>}
      >
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {stages.map((s, idx) => {
            const active = stage === s.stage;
            return (
              <li key={s.stage} className={idx === stages.length - 1 ? "col-span-2 sm:col-span-1" : undefined}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => pick(pm, active ? null : s.stage)}
                  className={cn(PICK, "block h-full w-full rounded-lg text-left border p-3 hover:border-rose", active ? "border-wine bg-blush" : "border-blush-deep bg-cream")}
                >
                  <span className="text-[0.68rem] font-medium uppercase tracking-[0.14em] text-gold-deep">{idx + 1}. {s.label}</span>
                  <span className="tabular mt-1 block font-serif text-3xl font-semibold leading-none text-wine">{s.count}</span>
                  <span className="mt-1.5 block text-xs text-ink-soft">
                    {s.avgDays === null ? "Final stage" : `${formatDays(s.avgDays)} average`}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-xs text-ink-soft">Average days is the time jobs spend in each stage before moving on. Select a stage to list its jobs.</p>
      </Card>

      <Card title="Project managers by stage" padding="none" className="mb-6">
        {/* Phones: one block per manager with only the stages that hold jobs. The full matrix returns from 640px. */}
        <ul className="divide-y divide-blush-deep/70 sm:hidden" aria-label="Jobs per project manager and stage">
          {pms.map((p) => {
            const cells = stages.map((s) => ({ s, c: cell(p.id, s.stage) })).filter((x) => x.c?.count);
            const rowTotal = cells.reduce((a, x) => a + (x.c?.count ?? 0), 0);
            return (
              <li key={p.id} className="px-4 py-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <button type="button" onClick={() => pick(pm === p.id && !stage ? null : p.id, null)} className={cn(PICK, "min-h-10 text-left text-[0.95rem] font-medium text-wine hover:underline", pm === p.id && "font-semibold")}>
                    {p.name}
                  </button>
                  <span className="tabular text-sm text-ink-soft">{rowTotal} {rowTotal === 1 ? "job" : "jobs"}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {cells.map(({ s, c }) => {
                    const active = pm === p.id && stage === s.stage;
                    return (
                      <button
                        key={s.stage}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${p.name}, ${s.label}: ${c?.count} jobs`}
                        onClick={() => pick(p.id, s.stage)}
                        className={cn(PICK, "tabular min-h-12 rounded border px-2 py-1 text-left hover:border-rose", active ? "border-wine bg-blush" : "border-blush-deep")}
                      >
                        <span className="block truncate text-[0.65rem] uppercase tracking-[0.06em] text-ink-soft">{s.label}</span>
                        <span className={cn("block text-base leading-tight text-ink", active && "font-semibold text-wine")}>
                          {c?.count}
                          {c?.avgDays != null && <span className="ml-1.5 text-[0.7rem] text-ink-soft">{Math.round(c.avgDays)}d</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="relative hidden overflow-x-auto sm:block" tabIndex={0} role="region" aria-label="Project manager by stage matrix, scrolls sideways on small screens">
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <caption className="sr-only">Jobs per project manager and stage</caption>
            <thead>
              <tr className="border-b border-blush-deep text-[0.68rem] uppercase tracking-[0.06em] text-ink-soft lg:tracking-[0.14em]">
                <th scope="col" className="sticky left-0 z-10 bg-cream px-4 py-2.5 text-left font-medium sm:px-6">Project manager</th>
                {stages.map((s) => (
                  <th key={s.stage} scope="col" className="px-1 py-2.5 text-center font-medium lg:px-2">{s.label}</th>
                ))}
                <th scope="col" className="px-3 py-2.5 text-right font-medium sm:pr-6">Total</th>
              </tr>
            </thead>
            <tbody>
              {pms.map((p) => {
                const rowTotal = matrix.filter((c) => c.pmId === p.id).reduce((a, c) => a + c.count, 0);
                return (
                  <tr key={p.id} className="border-b border-blush-deep/70 last:border-b-0">
                    <th scope="row" className="sticky left-0 z-10 bg-cream px-4 py-1.5 text-left font-medium sm:px-6">
                      <button type="button" onClick={() => pick(pm === p.id && !stage ? null : p.id, null)} className={cn(PICK, "min-h-10 whitespace-nowrap text-left text-wine hover:underline", pm === p.id && "font-semibold")}>
                        {p.name}
                      </button>
                    </th>
                    {stages.map((s) => {
                      const c = cell(p.id, s.stage);
                      const n = c?.count ?? 0;
                      const active = pm === p.id && stage === s.stage;
                      return (
                        <td key={s.stage} className="px-1 py-1 text-center">
                          {n ? (
                            <button
                              type="button"
                              aria-pressed={active}
                              aria-label={`${p.name}, ${s.label}: ${n} jobs`}
                              onClick={() => pick(p.id, s.stage)}
                              className={cn(PICK, "tabular min-h-11 w-full min-w-11 rounded px-2 py-1 text-center hover:bg-blush", active && "bg-blush font-semibold text-wine")}
                            >
                              <span className="block text-base text-ink">{n}</span>
                              <span className="block text-[0.68rem] text-ink-soft">{c?.avgDays == null ? "" : `${Math.round(c.avgDays)}d`}</span>
                            </button>
                          ) : (
                            <span className="text-ink-soft">
                              <span aria-hidden="true">–</span>
                              <span className="sr-only">No jobs</span>
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="tabular px-3 py-1 text-right font-medium sm:pr-6">{rowTotal}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="px-4 pb-4 pt-3 text-xs text-ink-soft sm:px-6">Each cell shows jobs now in the stage and, beneath it, the average days they spend there.</p>
      </Card>

      <div ref={listRef} className="scroll-mt-20">
        <Card
          title={heading}
          padding="none"
          action={
            <span className="flex gap-2 text-sm font-medium">
              {(pm || stage) && (
                <button type="button" onClick={() => { setPm(null); setStage(null); setShowAll(false); }} className="inline-flex min-h-10 items-center px-2 text-wine hover:underline">Clear</button>
              )}
              <Link href={jobsHref({ pm, stage })} className="inline-flex min-h-10 items-center px-2 text-wine hover:underline">Open in Jobs</Link>
            </span>
          }
        >
          <p className="mb-2 px-4 text-sm text-ink-soft sm:px-6" aria-live="polite">{formatNumber(jobs.length)} {jobs.length === 1 ? "job" : "jobs"}</p>
          <DataTable caption="Jobs for the selected stage and project manager" columns={columns} rows={showAll ? jobs : jobs.slice(0, LIMIT)} rowKey={(j) => j.id} rowHref={(j) => `/jobs/${j.id}/`} empty="No jobs in this selection." className="pb-1" />
          {jobs.length > LIMIT && !showAll && (
            <div className="border-t border-blush-deep/70 px-4 py-3 text-center sm:px-6">
              <button type="button" onClick={() => setShowAll(true)} className="min-h-11 px-3 text-sm font-medium text-wine hover:underline">
                Show all {jobs.length} jobs
              </button>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
