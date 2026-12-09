"use client";

import { DocStatus, issuePhrase } from "@/components/contractors/DocStatus";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getComplianceIssues, type ContractorDocRow } from "@/lib/db/queries";
import { formatDate } from "@/lib/format";

const columns: Column<ContractorDocRow>[] = [
  { key: "contractor", header: "Contractor", primary: true, cell: (d) => d.contractorName },
  { key: "doc", header: "Document", mobile: "title", cell: (d) => d.label },
  { key: "problem", header: "Problem", mobile: "hidden", className: "hidden md:table-cell", cell: (d) => issuePhrase(d) },
  { key: "expires", header: "Expires", mobile: "meta", className: "whitespace-nowrap", cell: (d) => (d.expiresOn ? formatDate(d.expiresOn) : "Not on file") },
  { key: "status", header: "Status", mobile: "trailing", cell: (d) => <DocStatus status={d.status} /> },
];

/** Every expiring, expired or missing document. Rows open the contractor, where Mark received lives. */
export function ComplianceReport() {
  const rows = useQuery(getComplianceIssues, []);
  const count = (s: string) => rows.filter((d) => d.status === s).length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile label="Expiring soon" value={String(count("expiring"))} hint="Within 30 days" href="/contractors/?show=issues" />
        <StatTile label="Expired" value={String(count("expired"))} hint="Past the expiration date" href="/contractors/?show=issues" />
        <StatTile label="Missing" value={String(count("missing"))} hint="Required, not on file" href="/contractors/?show=issues" />
      </div>
      <Card padding="none" title={`Documents needing attention (${rows.length})`}>
        <DataTable
          caption="Contractor compliance issues"
          columns={columns}
          rows={rows}
          rowKey={(d) => `${d.contractorId}-${d.docType}`}
          rowHref={(d) => `/contractors/${d.contractorId}/#contractor-documents`}
          empty="Every required document is current."
          className="pb-1"
        />
      </Card>
    </div>
  );
}
