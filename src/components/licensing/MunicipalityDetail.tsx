"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { DEMO_TODAY } from "@/data/types";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInspectionSchedule, getMunicipalities, getMunicipality, type InspectionScheduleRow } from "@/lib/db/queries";
import { daysBetween, formatDate, formatDateShort, formatMoney } from "@/lib/format";
import { jobsHref, licenseStatus } from "@/lib/selectors";
import { LicenseStatus } from "./LicenseStatus";

// Fictional inspectors. Each municipality has two; an entry picks one by its id.
const INSPECTORS = [
  ["Dana Whitlock", "Reuben Okafor"],
  ["Imani Castellanos", "Walter Prescott"],
  ["Greta Lindahl", "Marcus Odum"],
  ["Soledad Rivera", "Hollis Brandt"],
  ["Priya Anand", "Desmond Hale"],
  ["Nora Fitzgerald", "Tomas Beaumont"],
];

function inspectorFor(row: InspectionScheduleRow, muniIndex: number): string {
  const pair = INSPECTORS[muniIndex % INSPECTORS.length];
  const digits = Number(row.jobId.replace(/\D/g, "")) || 0;
  return pair[digits % 2];
}

const TYPE_LABEL = { "mid-roof": "Mid-roof", final: "Final", ladder: "Ladder" } as const;

function ResultBadge({ result }: { result: InspectionScheduleRow["result"] }) {
  if (result === "scheduled") return <Badge tone="neutral">Scheduled</Badge>;
  return <StatusBadge status={result} />;
}

/** One municipality: license, code notes, permit steps, required inspections and the log. */
export function MunicipalityDetail({ id }: { id: string }) {
  const muni = useQuery((db) => getMunicipality(db, id), [id]);
  const log = useQuery((db) => getInspectionSchedule(db, id), [id]);
  const index = Math.max(0, useQuery(getMunicipalities, []).findIndex((m) => m.id === id));

  if (!muni) {
    return <PageHeader title="Municipality not found" subtitle="This municipality is not in the demo data." backHref="/licensing/" backLabel="Licensing" />;
  }

  const status = licenseStatus(muni.license);
  const left = daysBetween(DEMO_TODAY, muni.license.expiration);
  const leftText = left < 0 ? `Expired ${-left} days ago` : `${left} days remaining`;

  const columns: Column<InspectionScheduleRow>[] = [
    { key: "date", header: "Date", primary: true, cell: (r) => formatDateShort(r.date) },
    {
      key: "job",
      header: "Job address",
      mobile: "title",
      cell: (r) => (
        <Link href={`/jobs/${r.jobId}/`} className="relative z-10 text-wine hover:underline">
          {r.jobAddress} <span className="text-ink-soft">({r.jobNumber})</span>
        </Link>
      ),
    },
    { key: "type", header: "Type", cell: (r) => TYPE_LABEL[r.type] },
    { key: "result", header: "Result", mobile: "trailing", cell: (r) => <ResultBadge result={r.result} /> },
    { key: "inspector", header: "Inspector", cell: (r) => inspectorFor(r, index) },
  ];

  return (
    <>
      <PageHeader title={muni.name} subtitle={`${muni.county} · ${muni.codeEdition}`} backHref="/licensing/" backLabel="Licensing" />

      <div className="grid gap-4 lg:grid-cols-5 lg:gap-6">
        <Card title="License" className="lg:col-span-2">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            {[
              ["License", muni.license.name],
              ["Number", <span key="n" className="tabular">{muni.license.number}</span>],
              ["Issued", formatDate(muni.license.issued)],
              ["Expires", formatDate(muni.license.expiration)],
              ["Status", <LicenseStatus key="s" status={status} />],
            ].map(([label, value], i) => (
              <div key={i} className="contents">
                <dt className="text-ink-soft">{label}</dt>
                <dd className="flex justify-end text-right font-medium text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-ink-soft">{leftText}.</p>
        </Card>

        <Card title="Code notes" className="lg:col-span-3">
          <ul className="space-y-2.5 text-[0.95rem] text-ink">
            {muni.codeNotes.map((note) => (
              <li key={note} className="flex gap-3">
                <span aria-hidden="true" className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-gold" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-ink-soft">
            <Link href={jobsHref({ muni: muni.id })} className="font-medium text-wine hover:underline">
              {muni.jobCount} jobs in {muni.name}
            </Link>
          </p>
        </Card>

        <Card title="Permit process" className="lg:col-span-3">
          <p className="mb-4 text-sm text-ink-soft">
            {muni.permit.portal} · fee {formatMoney(muni.permit.feeCents, { cents: false })} · typical turnaround {muni.permit.turnaroundDays}{" "}
            {muni.permit.turnaroundDays === 1 ? "business day" : "business days"}
          </p>
          <ol className="space-y-3">
            {muni.permit.steps.map((step, i) => (
              <li key={step} className="flex gap-3 text-[0.95rem] text-ink">
                <span className="tabular w-6 shrink-0 font-serif text-xl font-semibold leading-6 text-gold-deep">{i + 1}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </Card>

        <Card title="Required inspections" className="lg:col-span-2">
          <ul className="divide-y divide-blush-deep/70">
            {muni.inspections.map((req) => (
              <li key={req.type} className="py-3 first:pt-0 last:pb-0">
                <p className="flex items-baseline justify-between gap-3 text-sm font-medium text-ink">
                  {TYPE_LABEL[req.type]}
                  <span className={req.required ? "text-wine" : "text-ink-soft"}>{req.required ? "Required" : "Not required"}</span>
                </p>
                <p className="mt-1 text-sm text-ink-soft">{req.note}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card padding="none" title="Inspection log" className="mt-4 lg:mt-6" action={<span className="text-sm text-ink-soft">{log.length} entries</span>}>
        <DataTable caption={`Inspection log for ${muni.name}`} columns={columns} rows={log} rowKey={(r) => r.id} empty="No inspections logged yet." />
      </Card>
    </>
  );
}
