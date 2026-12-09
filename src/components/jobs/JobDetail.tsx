"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { STAGES, STAGE_LABELS } from "@/data/types";
import { PageHeader } from "@/components/shell/PageHeader";
import { JobStockMoves } from "@/components/inventory/JobStockMoves";
import { JobOrders } from "@/components/orders/JobOrders";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getJob } from "@/lib/db/queries";
import { formatDate, formatDays, formatMoney, formatNumber } from "@/lib/format";
import { daysInStage, jobsHref } from "@/lib/selectors";
import { JobInvoices } from "./JobInvoices";

const LINK = "-my-3 inline-block py-3 text-wine hover:underline";

/** One job: details, stage timeline, its material orders and its contractor invoices. */
export function JobDetail({ id }: { id: string }) {
  const job = useQuery((db) => getJob(db, id), [id]);

  if (!job) {
    return <PageHeader title="Job not found" subtitle="This job is not in the demo data." backHref="/jobs/" backLabel="Jobs" />;
  }

  const reached = STAGES.indexOf(job.stage);
  const facts: [string, ReactNode][] = [
    ["Project manager", <Link key="pm" href={jobsHref({ pm: job.pmId })} className={LINK}>{job.pmName}</Link>],
    ["Type", <StatusBadge key="type" status={job.type} />],
    ["Squares", formatNumber(job.squares)],
    ["Shingle line", job.shingleName],
    ["Municipality", <Link key="muni" href={`/licensing/${job.muniId}/`} className={LINK}>{job.muniName}</Link>],
    ["Contract price", formatMoney(job.contractCents)],
  ];

  return (
    <>
      <PageHeader
        title={job.customer}
        subtitle={`${job.number} · ${job.address}, ${job.town}, CO`}
        backHref="/jobs/"
        backLabel="Jobs"
        actions={
          <>
            <ButtonLink href={`/inventory/?panel=move&job=${job.id}`} variant="secondary">Pull from stock</ButtonLink>
            <ButtonLink href={`/orders/new/?job=${job.id}`}>Smart Order</ButtonLink>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-5 lg:gap-6">
        <Card title="Job details" className="lg:col-span-2">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-ink-soft">{label}</dt>
                <dd className="tabular text-right font-medium text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card
          title="Stage timeline"
          className="lg:col-span-3"
          action={
            <Link href={jobsHref({ stage: job.stage })} className={`text-sm font-medium ${LINK}`}>
              All jobs in {STAGE_LABELS[job.stage]}
            </Link>
          }
        >
          <ol className="text-sm">
            {STAGES.map((stage, i) => {
              const date = job.stageDates[stage];
              const days = daysInStage(job, stage);
              const current = i === reached;
              return (
                <li key={stage} className="grid grid-cols-[1fr_auto_4.5rem] items-baseline gap-x-3 border-b border-blush-deep/70 py-2.5 last:border-b-0">
                  <span className={date ? (current ? "font-semibold text-wine" : "text-ink") : "text-ink-soft"}>
                    {STAGE_LABELS[stage]}
                    {current && <span className="ml-2 text-[0.68rem] font-medium uppercase tracking-[0.14em] text-gold-deep">Current</span>}
                  </span>
                  <span className="tabular text-ink-soft">{formatDate(date)}</span>
                  <span className="tabular text-right text-ink-soft">{days === null ? "" : formatDays(days)}</span>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      <JobOrders jobId={job.id} />
      <JobStockMoves jobId={job.id} />

      <Card title="Contractor invoices" padding="none" className="mt-4 lg:mt-6">
        <JobInvoices jobId={job.id} />
      </Card>
    </>
  );
}
