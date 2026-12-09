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
    { key: "number", header: "Invoice", primary: true, cell: (i) => i.number },
    { key: "job", header: "Job", cell: (i) => `${i.jobNumber} ${i.jobCustomer}` },
    { key: "due", header: "Due", mobile: "title", mobileLabel: true, className: "whitespace-nowrap", cell: (i) => formatDate(i.dueDate) },
    {
      key: "age",
      header: "Aging",
      mobile: "hidden",
      className: "hidden lg:table-cell",
      cell: (i) => {
        const late = daysBetween(i.dueDate, DEMO_TODAY);
        return late > 0 ? `${late} days late (${AGING_LABELS[agingBucket(i)]})` : "Not yet due";
      },
    },
    { key: "status", header: "Status", mobile: "aside", cell: (i) => <StatusBadge status={invoiceDisplayStatus(i)} /> },
    { key: "total", header: "Amount", align: "right", mobile: "trailing", cell: (i) => formatMoney(i.totalCents) },
    {
      key: "pay",
      header: "",
      align: "right",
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
      caption={caption}
      columns={columns}
      rows={rows}
      rowKey={(i) => i.id}
      rowHref={(i) => `/invoices/${i.id}/`}
      footer={{ number: "Total", total: formatMoney(rows.reduce((n, r) => n + r.totalCents, 0)) }}
    />
  );
}
