"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { DEMO_TODAY, type Contractor } from "@/data/types";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getContractorDocuments, type ContractorDocRow } from "@/lib/db/queries";
import { addDays, formatDate, formatDateShort } from "@/lib/format";
import { useDemoStore } from "@/store/demo-store";
import { DocStatus, issuePhrase, relativeDays, severity } from "./DocStatus";
import { DocumentPreview } from "./DocumentPreview";

function detail(d: ContractorDocRow): string {
  if (d.status === "missing") return "Not on file";
  return [d.carrier, d.reference].filter(Boolean).join(" · ") || `Received ${formatDate(d.receivedOn)}`;
}

/** The one-line summary: "2 need attention: COI expires in 12 days · W-9 missing". */
function summaryLine(docs: ContractorDocRow[]): string {
  const issues = docs.filter((d) => d.status !== "current").sort((a, b) => severity(b.status) - severity(a.status));
  if (!issues.length) return "All documents current";
  return `${issues.length} ${issues.length === 1 ? "needs" : "need"} attention: ${issues.map(issuePhrase).join(" · ")}`;
}

/** Required documents for one contractor, with expiring, expired and missing ones called out. */
export function ContractorDocuments({ contractor }: { contractor: Contractor }) {
  const docs = useQuery((db) => getContractorDocuments(db, contractor.id), [contractor.id]);
  const { markDocumentReceived } = useDemoStore();
  const [viewing, setViewing] = useState<ContractorDocRow | null>(null);
  const [receiving, setReceiving] = useState<ContractorDocRow | null>(null);

  const issues = docs.filter((d) => d.status !== "current").length;

  const columns: Column<ContractorDocRow>[] = [
    { key: "doc", header: "Document", primary: true, cell: (d) => d.label },
    { key: "detail", header: "Detail", mobile: "hidden", className: "hidden lg:table-cell text-ink-soft", cell: detail },
    {
      key: "expires",
      header: "Expires",
      className: "whitespace-nowrap",
      cell: (d) => {
        if (d.status === "missing") return <span className="text-ink-soft">Not on file</span>;
        if (!d.expiresOn) return <span className="text-ink-soft">No expiration</span>;
        return (
          <>
            <span className="sm:hidden">{d.expiresOn && d.expiresOn.slice(0, 4) !== DEMO_TODAY.slice(0, 4) ? formatDate(d.expiresOn) : formatDateShort(d.expiresOn)}</span>
            <span className="hidden sm:inline">{formatDate(d.expiresOn)}</span>
            <span className="text-ink-soft"> · {relativeDays(d.daysLeft ?? 0)}</span>
          </>
        );
      },
    },
    { key: "status", header: "Status", mobile: "aside", cell: (d) => <DocStatus status={d.status} /> },
    {
      key: "actions",
      header: "Action",
      align: "right",
      mobile: "trailing",
      cell: (d) => (
        <span className="flex items-center justify-end gap-2">
          {d.documentId !== null && (
            <Button variant="secondary" size="sm" onClick={() => setViewing(d)} aria-label={`View ${d.label}`}>
              View
            </Button>
          )}
          {d.status !== "current" && (
            <Button variant="gold" size="sm" onClick={() => setReceiving(d)} aria-label={`Mark ${d.label} received`}>
              Mark received
            </Button>
          )}
        </span>
      ),
    },
  ];

  const renewing = receiving?.documentId != null;
  const expiry = receiving && receiving.docType !== "w9" ? addDays(DEMO_TODAY, 365) : null;

  return (
    <>
      <Card id="contractor-documents" padding="none" title="Documents" className="mb-6 scroll-mt-20">
        <p
          role="status"
          className="flex items-center gap-2 px-4 pb-3 text-sm font-medium sm:px-6"
        >
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${issues ? (docs.some((d) => d.status === "expired" || d.status === "missing") ? "bg-wine" : "bg-gold") : "bg-sage"}`} />
          <span className={issues ? "text-ink" : "text-sage"}>{summaryLine(docs)}</span>
        </p>
        <DataTable caption={`${contractor.name} required documents`} columns={columns} rows={docs} rowKey={(d) => d.docType} className="pb-1" />
      </Card>

      <DocumentPreview doc={viewing} contractor={contractor} onClose={() => setViewing(null)} />

      <ConfirmDialog
        open={receiving !== null}
        title={`Mark ${receiving?.label ?? "document"} received?`}
        confirmLabel="Mark received"
        onCancel={() => setReceiving(null)}
        onConfirm={() => {
          if (receiving) markDocumentReceived(receiving.contractorId, receiving.docType);
          setReceiving(null);
        }}
      >
        {receiving && (
          <>
            This {renewing ? "records a renewed" : "records a new"} {receiving.label.toLowerCase()} for {contractor.name}, received {formatDate(DEMO_TODAY)}.{" "}
            {expiry ? `It will be current until ${formatDate(expiry)}.` : "It has no expiration."}
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
