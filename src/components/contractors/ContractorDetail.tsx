"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ContractorDocuments } from "./ContractorDocuments";
import { PageHeader } from "@/components/shell/PageHeader";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getContractorSummary, getInvoices, type InvoiceRow } from "@/lib/db/queries";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { invoiceDisplayStatus } from "@/lib/selectors";

type Filter = "due" | "paid" | "all";

const columns: Column<InvoiceRow>[] = [
  { key: "number", header: "Invoice", primary: true, cell: (i) => i.number },
  { key: "job", header: "Job", cell: (i) => `${i.jobNumber} · ${i.jobAddress}, ${i.jobTown}` },
  { key: "issued", header: "Issued", mobile: "hidden", className: "hidden whitespace-nowrap lg:table-cell", cell: (i) => formatDate(i.issueDate) },
  { key: "due", header: "Due", mobile: "title", mobileLabel: true, className: "whitespace-nowrap", cell: (i) => formatDate(i.dueDate) },
  { key: "status", header: "Status", mobile: "aside", cell: (i) => <StatusBadge status={invoiceDisplayStatus(i)} /> },
  { key: "total", header: "Total", align: "right", mobile: "trailing", cell: (i) => formatMoney(i.totalCents) },
];

export function ContractorDetail({ id }: { id: string }) {
  const summary = useQuery((db) => getContractorSummary(db, id), [id]);
  const invoices = useQuery((db) => getInvoices(db, { contractorId: id }), [id]);
  const param = useSearchParams().get("show");
  const filter: Filter = param === "paid" || param === "all" ? param : "due";

  if (!summary) return <PageHeader title="Contractor not found" backHref="/contractors/" backLabel="Contractors" />;

  const lastPaid = invoices.reduce<string | null>((latest, i) => (i.paidDate && (!latest || i.paidDate > latest) ? i.paidDate : latest), null);
  const due = invoices.filter((i) => i.status === "due");
  const paid = invoices.filter((i) => i.status === "paid");
  const rows = filter === "due" ? due : filter === "paid" ? paid : invoices;
  const tabs: { key: Filter; label: string; n: number }[] = [
    { key: "due", label: "Due", n: due.length },
    { key: "paid", label: "Paid", n: paid.length },
    { key: "all", label: "All", n: invoices.length },
  ];

  return (
    <>
      <PageHeader
        title={summary.name}
        subtitle={`${summary.trade} · Net ${summary.termsDays} terms · Working with us since ${formatDate(summary.since)}`}
        backHref="/contractors/"
        backLabel="Contractors"
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5 sm:gap-4">
        <StatTile label="Paid this year" value={formatMoney(summary.paidCents, { cents: false })} hint={`${summary.paidCount} invoices`} href={`/contractors/${id}/?show=paid#contractor-invoices`} />
        <StatTile label="Due now" value={formatMoney(summary.dueCents, { cents: false })} hint={summary.overdueCount ? `${summary.overdueCount} overdue` : `${summary.dueCount} open`} href={`/contractors/${id}/?show=due#contractor-invoices`} />
        <StatTile label="Invoices" value={formatNumber(summary.count)} hint="This year" href={`/contractors/${id}/?show=all#contractor-invoices`} />
        <StatTile label="Average invoice" value={formatMoney(summary.avgCents, { cents: false })} hint="Across all invoices" href={`/contractors/${id}/?show=all#contractor-invoices`} />
        <StatTile label="Last paid" value={lastPaid ? formatDate(lastPaid) : "None yet"} hint="Most recent payment" href={`/contractors/${id}/?show=paid#contractor-invoices`} className="col-span-2 lg:col-span-1" />
      </div>

      <ContractorDocuments contractor={summary} />

      <Card id="contractor-invoices" padding="none" title="Invoices" className="scroll-mt-20" action={
        <div role="group" aria-label="Filter invoices" className="flex gap-4 text-sm">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={`/contractors/${id}/?show=${t.key}#contractor-invoices`}
              replace
              scroll={false}
              aria-current={filter === t.key ? "true" : undefined}
              className={cn("inline-flex min-h-10 items-center border-b-2 py-1", filter === t.key ? "border-gold font-semibold text-wine" : "border-transparent text-ink-soft hover:text-wine")}
            >
              {t.label} ({t.n})
            </Link>
          ))}
        </div>
      }>
        <DataTable
          caption={`${summary.name} invoices`}
          columns={columns}
          rows={rows}
          rowKey={(i) => i.id}
          rowHref={(i) => `/invoices/${i.id}/`}
          empty={filter === "due" ? "Nothing is due. Every invoice is paid." : "No invoices to show."}
          className="pb-1"
        />
      </Card>

    </>
  );
}
