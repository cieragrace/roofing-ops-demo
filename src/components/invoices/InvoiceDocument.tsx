"use client";

import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/shell/Logo";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { COMPANY } from "@/data/company";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getContractor, getInvoice } from "@/lib/db/queries";
import { invoiceDisplayStatus, lineTotalCents } from "@/lib/selectors";
import { useDemoStore } from "@/store/demo-store";

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[0.65rem] font-medium uppercase tracking-[0.16em] text-ink-soft">{label}</dt>
      <dd className="tabular mt-0.5 text-sm text-ink">{children}</dd>
    </div>
  );
}

/** Printed-invoice look: a white letter-size page centered on the blush background. */
export function InvoiceDocument({ id }: { id: string }) {
  const invoice = useQuery((db) => getInvoice(db, id), [id]);
  const contractor = useQuery((db) => (invoice ? getContractor(db, invoice.contractorId) : undefined), [invoice?.contractorId]);
  const { markInvoicePaid } = useDemoStore();
  const [confirming, setConfirming] = useState(false);

  if (!invoice || !contractor) {
    return <p className="rounded-lg border border-dashed border-blush-deep px-4 py-8 text-center text-sm text-ink-soft">Invoice not found.</p>;
  }

  const status = invoiceDisplayStatus(invoice);
  const paid = status === "paid";
  const subtotal = invoice.lines.reduce((n, l) => n + lineTotalCents(l), 0);
  const backHref = `/contractors/${invoice.contractorId}/`;

  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0 text-sm font-medium">
          <Link href="/ap/" className="inline-flex min-h-10 items-center gap-1.5 text-wine hover:underline">
            <span aria-hidden="true">←</span> AP / Payroll
          </Link>
          <span aria-hidden="true" className="text-ink-soft">/</span>
          <Link href={backHref} className="inline-flex min-h-10 items-center text-wine hover:underline">
            {invoice.contractorName}
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!paid && (
            <Button variant="gold" onClick={() => setConfirming(true)}>
              Mark Paid
            </Button>
          )}
          <Button variant="primary" onClick={() => window.print()}>
            Print / Save PDF
          </Button>
        </div>
      </div>

      <article
        aria-label={`Invoice ${invoice.number}`}
        className="mx-auto w-full max-w-[8.5in] rounded-sm bg-white p-5 text-ink shadow-card sm:min-h-[11in] sm:p-12 print:min-h-0 print:max-w-none print:p-0 print:shadow-none"
      >
        {/* The contractor issued this invoice, so their name is the letterhead. */}
        <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5 border-b border-blush-deep pb-6">
          <div className="min-w-0">
            <p className="font-serif text-[1.75rem] font-semibold leading-tight text-ink sm:text-[2rem]">{invoice.contractorName}</p>
            <address className="mt-1.5 text-sm not-italic leading-relaxed text-ink-soft">
              {contractor.trade}
              <br />
              {contractor.address}, {contractor.cityLine}
              <br />
              {contractor.phone} · {contractor.email}
            </address>
          </div>
          <div className="text-left sm:text-right">
            <h1 className="text-4xl font-semibold leading-none text-wine">Invoice</h1>
            <p className="tabular mt-1.5 text-sm font-medium text-ink">{invoice.number}</p>
            <p
              className={`mt-2 inline-block rounded border px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-[0.22em] ${
                paid ? "border-sage text-sage" : status === "overdue" ? "border-wine text-wine" : "border-gold-deep text-gold-deep"
              }`}
            >
              {paid ? "Paid" : status === "overdue" ? "Past due" : "Due"}
            </p>
          </div>
        </header>

        <section className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="font-sans text-[0.65rem] font-medium uppercase tracking-[0.16em] text-ink-soft">Bill to</h2>
            <p className="mt-1 font-medium">{COMPANY.name}</p>
            <address className="mt-0.5 text-sm not-italic leading-relaxed text-ink-soft">
              {COMPANY.address}
              <br />
              {COMPANY.cityLine}
              <br />
              {COMPANY.email}
            </address>
          </div>
          <div>
            <h2 className="font-sans text-[0.65rem] font-medium uppercase tracking-[0.16em] text-ink-soft">Job site</h2>
            <p className="mt-1 font-medium">
              <Link href={`/jobs/${invoice.jobId}/`} className="text-wine hover:underline">
                {invoice.jobAddress}
              </Link>
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">
              {invoice.jobTown}, CO
              <br />
              {invoice.jobCustomer}
            </p>
          </div>
        </section>

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-blush-deep py-4 sm:grid-cols-4">
          <Meta label="Issued">{formatDate(invoice.issueDate)}</Meta>
          <Meta label="Due">{formatDate(invoice.dueDate)}</Meta>
          <Meta label="Paid">{invoice.paidDate ? formatDate(invoice.paidDate) : "Not yet paid"}</Meta>
          <Meta label="Job">
            <Link href={`/jobs/${invoice.jobId}/`} className="text-wine hover:underline">
              {invoice.jobNumber}
            </Link>
          </Meta>
        </dl>

        <table className="mt-6 w-full border-collapse text-sm">
          <caption className="sr-only">Invoice line items</caption>
          <thead>
            <tr className="border-b border-ink/30 text-left text-[0.65rem] uppercase tracking-[0.14em] text-ink-soft">
              <th scope="col" className="py-2 pr-2 font-medium">Description</th>
              <th scope="col" className="px-2 py-2 text-right font-medium">Qty</th>
              <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">Rate</th>
              <th scope="col" className="py-2 pl-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((l, i) => (
              <tr key={i} className="border-b border-blush-deep/80 align-top">
                <td className="py-2.5 pr-2">{l.description}</td>
                <td className="tabular whitespace-nowrap px-2 py-2.5 text-right">
                  {formatNumber(l.qty, l.qty % 1 ? 2 : 0)} <span className="text-ink-soft">{l.unit}</span>
                </td>
                <td className="tabular hidden px-2 py-2.5 text-right sm:table-cell">{formatMoney(l.unitCents)}</td>
                <td className="tabular py-2.5 pl-2 text-right">{formatMoney(lineTotalCents(l))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-5 ml-auto w-full max-w-xs text-sm">
          <div className="flex justify-between py-1">
            <dt className="text-ink-soft">Subtotal</dt>
            <dd className="tabular">{formatMoney(subtotal)}</dd>
          </div>
          <div className="mt-1 flex items-baseline justify-between border-t-2 border-wine pt-2">
            <dt className="font-medium">{paid ? "Total paid" : "Total due"}</dt>
            <dd className="tabular font-serif text-3xl font-semibold text-wine">{formatMoney(invoice.totalCents)}</dd>
          </div>
        </dl>

        {invoice.memo && (
          <p className="mt-8 border-t border-blush-deep pt-4 text-sm text-ink-soft">
            <span className="font-medium text-ink">Notes: </span>
            {invoice.memo}
          </p>
        )}
        <p className="mt-6 text-xs text-ink-soft">
          {paid ? `Paid in full on ${formatDate(invoice.paidDate)}.` : `Payment terms: Net ${contractor.termsDays}. Due ${formatDate(invoice.dueDate)}.`}
        </p>

        <footer className="mt-10 flex items-center gap-3 border-t border-blush-deep pt-4 text-xs text-ink-soft">
          <Logo variant="mark" className="[&_svg]:h-7" />
          <p>Received by {COMPANY.name} · demo document, all data fictional</p>
        </footer>
      </article>

      <ConfirmDialog
        open={confirming}
        title={`Mark ${invoice.number} as paid?`}
        confirmLabel="Mark Paid"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          markInvoicePaid(invoice.id);
          setConfirming(false);
        }}
      >
        {formatMoney(invoice.totalCents)} to {invoice.contractorName}. Every total in the demo updates.
      </ConfirmDialog>
      <div className="no-print mt-4 text-center">
        <ButtonLink href="/ap/" variant="secondary" size="sm">Back to AP report</ButtonLink>
      </div>
    </div>
  );
}
