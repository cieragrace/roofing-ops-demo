"use client";

import { Logo } from "@/components/shell/Logo";
import { Button } from "@/components/ui/Button";
import { COMPANY } from "@/data/company";
import { DEMO_TODAY } from "@/data/types";
import { addDays, formatDate } from "@/lib/format";
import { BidSummary } from "./BidSummary";
import type { Bid } from "./bid";

interface Props {
  bid: Bid;
  customer: string;
  address: string;
  onBack: () => void;
}

/** Printed-bid view: a white page that prints cleanly through window.print(). */
export function BidSheet({ bid, customer, address, onBack }: Props) {
  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-wine hover:underline">
          <span aria-hidden="true">←</span> Back to calculator
        </button>
        <Button onClick={() => window.print()}>Print / Save PDF</Button>
      </div>
      <article aria-label={`${bid.kind} bid`} className="mx-auto w-full max-w-[8.5in] rounded-sm bg-white p-5 text-ink shadow-card sm:min-h-[11in] sm:p-12 print:min-h-0 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-blush-deep pb-6">
          <Logo variant="compact" />
          <div className="text-left sm:text-right">
            <h1 className="text-4xl font-semibold leading-none text-wine">{bid.kind} Bid</h1>
            <p className="tabular mt-1.5 text-sm text-ink-soft">Prepared {formatDate(DEMO_TODAY)}</p>
            <p className="tabular text-sm text-ink-soft">Valid through {formatDate(addDays(DEMO_TODAY, 30))}</p>
          </div>
        </header>
        <section className="mt-6 grid break-inside-avoid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="font-sans text-[0.65rem] font-medium uppercase tracking-[0.16em] text-ink-soft">Prepared for</h2>
            <p className="mt-1 font-medium">{customer || "Customer name"}</p>
            {address && <p className="text-sm text-ink-soft">{address}</p>}
          </div>
          <div>
            <h2 className="font-sans text-[0.65rem] font-medium uppercase tracking-[0.16em] text-ink-soft">Prepared by</h2>
            <p className="mt-1 font-medium">{COMPANY.name}</p>
            <p className="text-sm text-ink-soft">{COMPANY.address}, {COMPANY.cityLine}<br />{COMPANY.phone}</p>
          </div>
        </section>
        {bid.scope.length > 0 && (
          <section className="mt-6 break-inside-avoid border-y border-blush-deep py-3">
            <h2 className="font-sans text-[0.65rem] font-medium uppercase tracking-[0.16em] text-ink-soft">Scope</h2>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {bid.scope.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </section>
        )}
        <div className="mt-4">
          <BidSummary bid={bid} print />
        </div>
        <p className="mt-8 text-xs text-ink-soft">This bid is an illustrative estimate built from demo prices. All names and figures are fictional.</p>
      </article>
    </div>
  );
}
