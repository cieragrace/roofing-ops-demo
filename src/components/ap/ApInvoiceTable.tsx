"use client";

import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { DEMO_TODAY } from "@/data/types";
import { daysBetween, formatDate, formatMoney } from "@/lib/format";
import type { InvoiceRow } from "@/lib/db/queries";
import { AGING_LABELS, agingBucket, invoiceDisplayStatus } from "@/lib/selectors";

interface Props {
  rows: InvoiceRow[];
  caption: string;
  onMarkPaid: (invoice: InvoiceRow) => void;
}

/** Open invoices for one contractor. Each row opens the invoice; Mark Paid asks first. */
export function ApInvoiceTable({ rows, caption, onMarkPaid }: Props) {
  const columns: Column<InvoiceRow>[] = [
    { key: "number", header: "Invoice", primary: true, className: "sm:w-[16%] lg:w-[13%]", cell: (i) => i.number },
    { key: "job", header: "Job", className: "whitespace-normal sm:w-[26%] lg:w-[21%]", cell: (i) => `${i.jobNumber} ${i.jobCustomer}` },
    { key: "due", header: "Due", mobile: "title", mobileLabel: true, className: "whitespace-nowrap sm:w-[19%] lg:w-[13%]", cell: (i) => formatDate(i.dueDate) },
    {
      key: "age",
      header: "Aging",
      mobile: "hidden",
      className: "hidden lg:table-cell lg:w-[22%]",
      cell: (i) => {
        const late = daysBetween(i.dueDate, DEMO_TODAY);
        return late > 0 ? `${late} days late (${AGING_LABELS[agingBucket(i)]})` : "Not yet due";
      },
    },
    { key: "status", header: "Status", mobile: "aside", className: "sm:w-[12%] lg:w-[9%]", cell: (i) => { const st = invoiceDisplayStatus(i); return <StatusBadge status={st} label={st === "due" ? "Open" : undefined} />; } },
    { key: "total", header: "Amount", footerLabel: false, align: "right", className: "sm:w-[13%] lg:w-[10%]", mobile: "trailing", cell: (i) => formatMoney(i.totalCents) },
    {
      key: "pay",
      header: "",
      align: "right",
      className: "sm:w-[14%] lg:w-[12%] sm:pr-6",
      mobile: "trailing",
      cell: (i) => (
        <Button variant="gold" size="sm" className="relative z-10" onClick={() => onMarkPaid(i)} aria-label={`Mark ${i.number} paid`}>
          Mark Paid
        </Button>
      ),
    },
  ];
  return (
    <DataTable
      className="sm:[&_table]:table-fixed"
      caption={caption}
      columns={columns}
      rows={rows}
      rowKey={(i) => i.id}
      rowHref={(i) => `/invoices/${i.id}/`}
      footer={{ number: "Total", total: formatMoney(rows.reduce((n, r) => n + r.totalCents, 0)) }}
    />
  );
}
