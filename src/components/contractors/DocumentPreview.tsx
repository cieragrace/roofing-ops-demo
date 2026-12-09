"use client";

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { COMPANY } from "@/data/company";
import type { Contractor } from "@/data/types";
import type { ContractorDocRow } from "@/lib/db/queries";
import { formatDate } from "@/lib/format";
import { DocStatus, relativeDays } from "./DocStatus";

const SHEET_TITLES: Record<ContractorDocRow["docType"], string> = {
  w9: "Request for Taxpayer Identification (summary)",
  coi: "Certificate of Liability Insurance (summary)",
  workers_comp: "Workers' Compensation Coverage (summary)",
  agreement: "Subcontractor Agreement (summary)",
  license: "Contractor License (summary)",
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[0.65rem] font-medium uppercase tracking-[0.16em] text-ink-soft">{label}</dt>
      <dd className="tabular mt-0.5 text-sm text-ink">{children}</dd>
    </div>
  );
}

function fields(doc: ContractorDocRow, contractor: Contractor): { label: string; value: ReactNode }[] {
  const received = formatDate(doc.receivedOn);
  const expires = doc.expiresOn ? `${formatDate(doc.expiresOn)} (${relativeDays(doc.daysLeft ?? 0)})` : "No expiration";
  switch (doc.docType) {
    case "w9":
      return [
        { label: "Name", value: contractor.name },
        { label: "Business type", value: contractor.trade },
        { label: "Address", value: `${contractor.address}, ${contractor.cityLine}` },
        { label: "Taxpayer ID", value: "XX-XXX0000 (masked, demo)" },
        { label: "Signed and received", value: received },
        { label: "Expires", value: expires },
      ];
    case "coi":
      return [
        { label: "Insured", value: contractor.name },
        { label: "Insurer", value: doc.carrier },
        { label: "Policy number", value: doc.reference },
        { label: "Coverage", value: "General liability, $1,000,000 per occurrence (demo)" },
        { label: "Certificate holder", value: COMPANY.name },
        { label: "Effective", value: received },
        { label: "Expires", value: expires },
      ];
    case "workers_comp":
      return [
        { label: "Covered business", value: contractor.name },
        { label: doc.isExemption ? "Exemption basis" : "Insurer", value: doc.carrier },
        { label: doc.isExemption ? "Exemption number" : "Policy number", value: doc.reference },
        { label: "Coverage", value: doc.isExemption ? "Exempt from coverage (sole proprietor)" : "Statutory limits (demo)" },
        { label: "Effective", value: received },
        { label: "Expires", value: expires },
      ];
    case "agreement":
      return [
        { label: "Between", value: `${COMPANY.name} and ${contractor.name}` },
        { label: "Reference", value: doc.reference },
        { label: "Term", value: "One year, renewed annually" },
        { label: "Signed", value: received },
        { label: "Renews", value: expires },
      ];
    case "license":
      return [
        { label: "Licensee", value: contractor.name },
        { label: "License number", value: doc.reference },
        { label: "Issuing authority", value: "Demo State Licensing Board" },
        { label: "Issued", value: received },
        { label: "Expires", value: expires },
      ];
  }
}

/** Printed-document look (white paper, like the invoice page) for one document on file. */
export function DocumentPreview({ doc, contractor, onClose }: { doc: ContractorDocRow | null; contractor: Contractor; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const open = doc !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const onBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={onBackdrop}
      className="confirm-dialog no-print fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(38rem,calc(100vw-2rem))] overflow-y-auto rounded-sm border-0 bg-transparent p-0 text-ink"
    >
      {doc && (
        <div className="bg-white p-5 shadow-panel sm:p-10">
          <header className="border-b border-blush-deep pb-4">
            <p className="font-serif text-2xl font-semibold leading-tight text-ink">{contractor.name}</p>
            <p className="mt-0.5 text-sm text-ink-soft">
              {contractor.address}, {contractor.cityLine}
            </p>
          </header>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
            <h2 id={titleId} className="min-w-0 text-2xl font-semibold leading-tight text-wine">
              {SHEET_TITLES[doc.docType]}
            </h2>
            <DocStatus status={doc.status} />
          </div>
          <dl className="mt-5 grid gap-x-6 gap-y-4 border-y border-blush-deep py-5 sm:grid-cols-2">
            {fields(doc, contractor).map((f) => (
              <Field key={f.label} label={f.label}>
                {f.value}
              </Field>
            ))}
          </dl>
          <p className="mt-4 text-xs leading-relaxed text-ink-soft">Demo summary sheet. All names, numbers and amounts are fictional.</p>
          <div className="mt-5 flex justify-end">
            <Button variant="secondary" onClick={onClose} autoFocus>
              Close
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
