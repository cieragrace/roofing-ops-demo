"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getContractorSummaries, type ContractorSummary } from "@/lib/db/queries";
import { formatMoney, formatNumber } from "@/lib/format";

const columns: Column<ContractorSummary>[] = [
  { key: "name", header: "Contractor", primary: true, cell: (c) => c.name },
  { key: "trade", header: "Trade", cell: (c) => c.trade },
  { key: "count", header: "Invoices", align: "right", cell: (c) => formatNumber(c.count) },
  { key: "paid", header: "Paid this year", align: "right", mobile: "hidden", cell: (c) => formatMoney(c.paidCents, { cents: false }) },
  {
    key: "due",
    header: "Due now",
    align: "right",
    mobile: "trailing",
    mobileLabel: true,
    cell: (c) => (
      <span className={c.dueCents > 0 ? "font-medium text-wine" : "text-ink-soft"}>{formatMoney(c.dueCents, { cents: false })}</span>
    ),
  },
];

/** Contractor list. `?show=due` keeps contractors with open invoices; `?sort=paid` orders by paid. */
export function ContractorsList() {
  const params = useSearchParams();
  const show = params.get("show") === "due" ? "due" : "all";
  const sort = params.get("sort") === "paid" ? "paid" : "default";

  const all = useQuery(getContractorSummaries, []);
  const active = all.filter((c) => c.count > 0);
  const totalPaid = all.reduce((a, c) => a + c.paidCents, 0);
  const totalDue = all.reduce((a, c) => a + c.dueCents, 0);
  const withDue = all.filter((c) => c.dueCents > 0).length;

  let rows = show === "due" ? all.filter((c) => c.dueCents > 0) : all;
  if (sort === "paid") rows = [...rows].sort((a, b) => b.paidCents - a.paidCents);

  const heading =
    show === "due" ? `Contractors with open invoices (${rows.length})` : sort === "paid" ? "All contractors, by amount paid" : "All contractors";

  return (
    <>
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile label="Paid this year" value={formatMoney(totalPaid, { cents: false })} hint="Highest paid first" href="/contractors/?sort=paid" />
        <StatTile label="Due now" value={formatMoney(totalDue, { cents: false })} hint={`${withDue} contractors with open invoices`} href="/contractors/?show=due" />
        <StatTile label="Active contractors" value={formatNumber(active.length)} hint="Invoiced this year" href="/contractors/" />
      </div>

      <Card
        padding="none"
        title={heading}
        action={
          (show !== "all" || sort !== "default") && (
            <Link href="/contractors/" replace scroll={false} className="text-sm font-medium text-wine hover:underline">
              Show all
            </Link>
          )
        }
      >
        <DataTable
          caption="Contractors"
          columns={columns}
          rows={rows}
          rowKey={(c) => c.id}
          rowHref={(c) => `/contractors/${c.id}/`}
          className="pb-1"
          footer={{
            name: "Total",
            count: formatNumber(rows.reduce((a, c) => a + c.count, 0)),
            paid: formatMoney(rows.reduce((a, c) => a + c.paidCents, 0), { cents: false }),
            due: formatMoney(rows.reduce((a, c) => a + c.dueCents, 0), { cents: false }),
          }}
        />
      </Card>
    </>
  );
}
