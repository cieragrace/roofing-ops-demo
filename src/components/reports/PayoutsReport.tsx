"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getContractorSummaries, type ContractorSummary } from "@/lib/db/queries";
import { formatMoney, formatMoneyCompact } from "@/lib/format";

const columns: Column<ContractorSummary>[] = [
  { key: "name", header: "Contractor", primary: true, cell: (c) => c.name },
  { key: "trade", header: "Trade", mobile: "hidden", className: "hidden md:table-cell", cell: (c) => c.trade },
  { key: "paid", header: "Paid", align: "right", cell: (c) => formatMoney(c.paidCents, { cents: false }) },
  { key: "due", header: "Due", align: "right", mobile: "trailing", mobileLabel: true, cell: (c) => formatMoney(c.dueCents, { cents: false }) },
  {
    key: "overdue",
    header: "Overdue",
    align: "right",
    cell: (c) => (c.overdueCents ? <span className="font-medium text-wine">{formatMoney(c.overdueCents, { cents: false })}</span> : <span className="text-ink-soft">None</span>),
  },
  {
    key: "split",
    header: "Paid share",
    mobile: "hidden",
    className: "hidden lg:table-cell",
    cell: (c) => {
      const all = c.paidCents + c.dueCents;
      return (
        <span className="flex h-2 w-28 overflow-hidden rounded-sm bg-blush-deep/60" aria-label={`${Math.round((c.paidCents / (all || 1)) * 100)} percent paid`}>
          <span className="bg-gold" style={{ width: `${(c.paidCents / (all || 1)) * 100}%` }} />
        </span>
      );
    },
  },
  { key: "count", header: "Invoices", align: "right", mobile: "hidden", cell: (c) => c.count },
];

export function PayoutsReport() {
  const rows = useQuery(getContractorSummaries, []);
  const paid = rows.reduce((a, c) => a + c.paidCents, 0);
  const due = rows.reduce((a, c) => a + c.dueCents, 0);
  const overdue = rows.reduce((a, c) => a + c.overdueCents, 0);
  const count = rows.reduce((a, c) => a + c.count, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile label="Paid" value={formatMoneyCompact(paid)} hint={`${rows.reduce((a, c) => a + c.paidCount, 0)} invoices paid`} href="/contractors/" />
        <StatTile label="Due" value={formatMoneyCompact(due)} hint={`${rows.reduce((a, c) => a + c.dueCount, 0)} open invoices`} href="/ap/" />
        <StatTile label="Overdue" value={formatMoneyCompact(overdue)} hint={`Of ${count} invoices in total`} href="/ap/" />
      </div>
      <Card
        padding="none"
        title="Paid and due by contractor"
        action={
          <span className="flex items-center gap-1.5 text-sm text-ink-soft">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-gold" /> Paid share of billed
          </span>
        }
      >
        <DataTable
          caption="Contractor payouts"
          columns={columns}
          rows={rows}
          rowKey={(c) => c.id}
          rowHref={(c) => `/contractors/${c.id}/`}
          footer={{
            name: "All contractors",
            paid: formatMoney(paid, { cents: false }),
            due: formatMoney(due, { cents: false }),
            overdue: formatMoney(overdue, { cents: false }),
            count,
          }}
        />
        <p className="px-4 pb-4 text-sm text-ink-soft sm:px-6 sm:pb-6">
          Select a contractor for their invoices. <Link href="/ap/" className="font-medium text-wine hover:underline">Open the AP report</Link> to record payments.
        </p>
      </Card>
    </div>
  );
}
