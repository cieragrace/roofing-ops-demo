"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getComplianceSummaries, getContractorSummaries, type ComplianceSummary, type ContractorSummary } from "@/lib/db/queries";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { plural } from "./DocStatus";

type Row = ContractorSummary & { docs: ComplianceSummary };

/** "All current" or "2 issues", colored by the worst problem. */
function DocsLabel({ docs }: { docs: ComplianceSummary }) {
  const tone = docs.issues === 0 ? "sage" : docs.expired + docs.missing > 0 ? "wine" : "gold";
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium", tone === "sage" && "text-sage", tone === "wine" && "text-wine", tone === "gold" && "text-gold-deep")}>
      <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", tone === "sage" && "bg-sage", tone === "wine" && "bg-wine", tone === "gold" && "bg-gold")} />
      {docs.issues === 0 ? "All current" : plural(docs.issues, "issue", "issues")}
    </span>
  );
}

const columns: Column<Row>[] = [
  { key: "name", header: "Contractor", primary: true, cell: (c) => c.name },
  { key: "trade", header: "Trade", cell: (c) => c.trade },
  { key: "count", header: "Invoices", align: "right", cell: (c) => formatNumber(c.count) },
  { key: "docs", header: "Documents", mobile: "aside", cell: (c) => <DocsLabel docs={c.docs} /> },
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
  const showParam = params.get("show");
  const show = showParam === "due" || showParam === "issues" ? showParam : "all";
  const sort = params.get("sort") === "paid" ? "paid" : "default";

  const summaries = useQuery(getContractorSummaries, []);
  const compliance = useQuery(getComplianceSummaries, []);
  const all: Row[] = summaries.map((c) => ({
    ...c,
    docs: compliance.find((d) => d.contractorId === c.id) ?? { contractorId: c.id, contractorName: c.name, required: 0, current: 0, expiring: 0, expired: 0, missing: 0, issues: 0 },
  }));
  const issueTotal = compliance.reduce((a, d) => a + d.issues, 0);
  const withIssues = compliance.filter((d) => d.issues > 0).length;
  const active = all.filter((c) => c.count > 0);
  const totalPaid = all.reduce((a, c) => a + c.paidCents, 0);
  const totalDue = all.reduce((a, c) => a + c.dueCents, 0);
  const withDue = all.filter((c) => c.dueCents > 0).length;

  let rows = show === "due" ? all.filter((c) => c.dueCents > 0) : show === "issues" ? all.filter((c) => c.docs.issues > 0) : all;
  if (sort === "paid") rows = [...rows].sort((a, b) => b.paidCents - a.paidCents);

  const heading =
    show === "due" ? `Contractors with open invoices (${rows.length})` : show === "issues" ? `Contractors with document issues (${rows.length})` : sort === "paid" ? "All contractors, by amount paid" : "All contractors";

  return (
    <>
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Paid this year" value={formatMoney(totalPaid, { cents: false })} hint={`Across ${plural(all.filter((c) => c.paidCents > 0).length, "contractor", "contractors")}`} href="/contractors/?sort=paid" />
        <StatTile label="Due now" value={formatMoney(totalDue, { cents: false })} hint={`${withDue} contractors with open invoices`} href="/contractors/?show=due" />
        <StatTile label="Compliance issues" value={formatNumber(issueTotal)} hint={issueTotal ? `Across ${plural(withIssues, "contractor", "contractors")}` : "All documents current"} href="/contractors/?show=issues" />
        <StatTile label="Active contractors" value={formatNumber(active.length)} hint="Invoiced this year" href="/contractors/" />
      </div>

      <Card
        padding="none"
        title={heading}
        action={
          (show !== "all" || sort !== "default") && (
            <Link href="/contractors/" replace scroll={false} className="inline-flex min-h-10 items-center px-1 text-sm font-medium text-wine hover:underline">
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
