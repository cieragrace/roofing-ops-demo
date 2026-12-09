"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { STAGE_LABELS } from "@/data/types";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getPermitAudit, getPermitCoverage, type PermitAuditIssue, type PermitAuditRow, type PermitCoverageRow } from "@/lib/db/queries";
import { formatDateShort, formatDays } from "@/lib/format";
import { jobsHref } from "@/lib/selectors";

const ISSUE: Record<PermitAuditIssue, { label: string; detail: string }> = {
  "no-permit": { label: "No permit", detail: "Sold over a week ago with no permit pulled." },
  "no-mid-roof": { label: "Mid-roof missing", detail: "Built without a logged mid-roof inspection." },
  "no-final": { label: "Final not logged", detail: "Built, final inspection not yet recorded." },
  "failed-final": { label: "Failed final", detail: "Failed a final inspection, no pass since." },
};

// Each table has one kind of link target: the whole row (gaps) or links in cells (coverage). Never both.
const LINK = "text-wine hover:underline";

const gapColumns: Column<PermitAuditRow>[] = [
  {
    key: "job",
    header: "Job",
    primary: true,
    cell: (r) => (
      <>
        {r.jobNumber} <span className="font-normal text-ink">· {r.address}</span>
      </>
    ),
  },
  { key: "issue", header: "Gap", className: "whitespace-nowrap", cell: (r) => <span title={ISSUE[r.issue].detail} className="font-medium text-wine">{ISSUE[r.issue].label}</span> },
  { key: "muni", header: "Municipality", cell: (r) => r.muniName },
  { key: "pm", header: "PM", mobile: "hidden", className: "hidden lg:table-cell", cell: (r) => r.pmName },
  { key: "stage", header: "Stage", mobile: "hidden", className: "hidden lg:table-cell", cell: (r) => STAGE_LABELS[r.stage] },
  { key: "since", header: "Since", align: "right", cell: (r) => `${formatDateShort(r.sinceDate)} · ${formatDays(r.daysOpen)}` },
];

const coverageColumns: Column<PermitCoverageRow>[] = [
  {
    key: "muni",
    header: "Municipality",
    primary: true,
    cell: (r) => (
      <Link href={`/licensing/${r.muniId}/`} className={LINK}>
        {r.muniName}
      </Link>
    ),
  },
  {
    key: "jobs",
    header: "Jobs",
    align: "right",
    cell: (r) => (
      <Link href={jobsHref({ muni: r.muniId })} className={LINK}>
        {r.jobs}
      </Link>
    ),
  },
  {
    key: "permitted",
    header: "Permits pulled",
    align: "right",
    mobileLabel: "Permits",
    cell: (r) => (r.permitRequired ? r.permitted : <span className="text-ink-soft">Not required</span>),
  },
  { key: "finals", header: "Finals passed", align: "right", mobile: "trailing", mobileLabel: true, cell: (r) => r.finalsPassed },
  { key: "failures", header: "Failed inspections", align: "right", mobile: "hidden", cell: (r) => r.failures },
];

export function PermitAuditReport() {
  const gaps = useQuery(getPermitAudit, []);
  const coverage = useQuery(getPermitCoverage, []);
  const jobs = coverage.reduce((a, r) => a + r.jobs, 0);
  // Permit totals count only the municipalities that require a re-roof permit.
  const permitMunis = coverage.filter((r) => r.permitRequired);
  const permitJobs = permitMunis.reduce((a, r) => a + r.jobs, 0);
  const permitted = permitMunis.reduce((a, r) => a + r.permitted, 0);
  const finals = coverage.reduce((a, r) => a + r.finalsPassed, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile label="Permits pulled" value={`${permitted} of ${permitJobs}`} hint="Jobs where a permit is required" href={jobsHref()} />
        <StatTile label="Finals passed" value={finals} hint="Jobs with a passed final" href="/licensing/" />
        <StatTile label="Open gaps" value={gaps.length} hint="Permit or inspection to check" href="#gaps" />
      </div>

      <Card id="gaps" padding="none" title="Jobs to check" className="scroll-mt-20" action={<span className="text-sm text-ink-soft">Select a row to open the job</span>}>
        <DataTable
          caption="Jobs missing a permit or inspection"
          columns={gapColumns}
          rows={gaps}
          rowKey={(r) => `${r.jobId}-${r.issue}`}
          rowHref={(r) => `/jobs/${r.jobId}/`}
          empty="No gaps. Every job has its permit and inspections on record."
        />
      </Card>

      <Card padding="none" title="Coverage by municipality">
        <DataTable
          caption="Permit coverage by municipality"
          columns={coverageColumns}
          rows={coverage}
          rowKey={(r) => r.muniId}
          footer={{ muni: "All municipalities", jobs, permitted, finals, failures: coverage.reduce((a, r) => a + r.failures, 0) }}
        />
      </Card>
    </div>
  );
}
