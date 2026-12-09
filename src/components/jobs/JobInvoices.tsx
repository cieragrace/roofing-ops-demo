"use client";

import { StatusBadge } from "@/components/ui/Badge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { formatDate, formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInvoices, type InvoiceRow } from "@/lib/db/queries";
import { invoiceDisplayStatus } from "@/lib/selectors";

const columns: Column<InvoiceRow>[] = [
  { key: "number", header: "Invoice", primary: true, cell: (i) => i.number },
  { key: "contractor", header: "Contractor", mobile: "title", cell: (i) => i.contractorName },
  { key: "due", header: "Due", mobileLabel: true, className: "whitespace-nowrap", cell: (i) => formatDate(i.dueDate) },
  { key: "status", header: "Status", mobile: "aside", cell: (i) => <StatusBadge status={invoiceDisplayStatus(i)} /> },
  { key: "total", header: "Total", align: "right", mobile: "trailing", cell: (i) => formatMoney(i.totalCents) },
];

/** Contractor invoices for one job, live from the database (reflects Mark Paid). */
export function JobInvoices({ jobId }: { jobId: string }) {
  const rows = useQuery((db) => getInvoices(db, { jobId }), [jobId]);
  return (
    <DataTable
      caption="Contractor invoices for this job"
      columns={columns}
      rows={rows}
      rowKey={(i) => i.id}
      rowHref={(i) => `/invoices/${i.id}/`}
      empty="No contractor invoices on file for this job yet."
    />
  );
}
