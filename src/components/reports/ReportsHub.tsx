"use client";

import Link from "next/link";
import { useQuery } from "@/lib/db/DemoDbProvider";
import {
  getComplianceIssues,
  getContractorSummaries,
  getPermitAudit,
  getPmProductionSummary,
  getProductionByMonth,
} from "@/lib/db/queries";
import { formatMoneyCompact, formatMonth, formatNumber } from "@/lib/format";
import { REPORTS } from "./ReportNav";

const DESCRIPTIONS = [
  "Roofs built each month, split into replacements and repairs. Select a month to see its jobs.",
  "Jobs, squares, average contract and repair share for each project manager.",
  "What each contractor has been paid and what is still due.",
  "Jobs with a missing permit or inspection, and permit coverage by municipality.",
  "Contractor documents that are expiring, expired or missing, with a link to each contractor.",
];

export function ReportsHub() {
  const months = useQuery(getProductionByMonth, []);
  const pms = useQuery(getPmProductionSummary, []);
  const contractors = useQuery(getContractorSummaries, []);
  const audit = useQuery(getPermitAudit, []);
  const docIssues = useQuery(getComplianceIssues, []);

  const built = months.reduce((a, m) => a + m.replace + m.repair, 0);
  const busiest = months.reduce((best, m) => (m.replace + m.repair > best.replace + best.repair ? m : best), months[0]);
  const top = pms.reduce((best, p) => (p.contractCents > best.contractCents ? p : best), pms[0]);
  const due = contractors.reduce((a, c) => a + c.dueCents, 0);
  const owed = contractors.filter((c) => c.dueCents > 0).length;
  const paid = contractors.reduce((a, c) => a + c.paidCents, 0);

  const stats: { value: string; hint: string }[] = [
    { value: `${built} roofs built`, hint: busiest ? `Busiest month: ${formatMonth(busiest.month)} (${busiest.replace + busiest.repair})` : "" },
    { value: `${pms.length} project managers`, hint: top ? `Highest contract value: ${top.firstName} (${formatMoneyCompact(top.contractCents)})` : "" },
    { value: `${formatMoneyCompact(paid)} paid`, hint: `${formatMoneyCompact(due)} still due across ${owed} ${owed === 1 ? "contractor" : "contractors"}` },
    { value: `${audit.length} open ${audit.length === 1 ? "gap" : "gaps"}`, hint: `${formatNumber(new Set(audit.map((a) => a.jobId)).size)} jobs need a permit or inspection check` },
    { value: `${docIssues.length} ${docIssues.length === 1 ? "document" : "documents"} to chase`, hint: `${new Set(docIssues.map((d) => d.contractorId)).size} contractors affected` },
  ];

  return (
    <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
      {REPORTS.map((r, i) => (
        <li key={r.href} className="sm:[&:last-child:nth-child(odd)]:col-span-2">
          <Link
            href={r.href}
            className="group flex h-full flex-col rounded-xl border border-blush-deep bg-cream p-5 shadow-card transition-colors hover:border-rose sm:p-6"
          >
            <h2 className="text-2xl font-semibold leading-tight text-wine">{r.label}</h2>
            <p className="mt-1.5 text-sm text-ink-soft">{DESCRIPTIONS[i]}</p>
            <p className="tabular mt-5 font-serif text-3xl font-semibold leading-none text-wine">{stats[i].value}</p>
            <p className="mt-2 text-sm text-ink-soft">{stats[i].hint}</p>
            <span aria-hidden="true" className="mt-auto self-end pt-4 text-lg text-gold-deep transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
