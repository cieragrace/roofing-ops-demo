"use client";

import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { COMPANY, SUPPLIER } from "@/data/company";
import { DEMO_TODAY } from "@/data/types";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInventory, getReorderList } from "@/lib/db/queries";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { RESTOCK_MULTIPLE } from "@/lib/inventory";

const LABEL = "font-sans text-[0.65rem] font-medium uppercase tracking-[0.16em] text-ink-soft";
const LINK = "inline-flex min-h-8 items-center text-wine hover:underline";

/** A printable white-paper list of what is at or below its reorder point, with a suggested quantity for each. */
export function ReorderSheet() {
  const rows = useQuery(getReorderList, []);
  const heldBack = useQuery((db) => getInventory(db).filter((i) => i.low && i.doNotReorder), []);
  const priced = rows.filter((r) => r.lineCents !== null);
  const total = priced.reduce((n, r) => n + (r.lineCents ?? 0), 0);
  const unpriced = rows.length - priced.length;
  const categories = [...new Set(rows.map((r) => r.category))];

  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/inventory/" className={`${LINK} gap-1.5 text-sm font-medium`}>
          <span aria-hidden="true">←</span> Inventory
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink href="/orders/new/" variant="secondary">Start Smart Order</ButtonLink>
          <Button onClick={() => window.print()}>Print / Save PDF</Button>
        </div>
      </div>

      <article
        aria-label="Reorder sheet"
        className="mx-auto w-full max-w-[8.5in] rounded-sm bg-white p-5 text-ink shadow-card sm:min-h-[11in] sm:p-12 print:min-h-0 print:max-w-none print:p-0 print:shadow-none"
      >
        <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5 border-b border-blush-deep pb-6">
          <div className="min-w-0">
            <p className={LABEL}>Order from</p>
            <p className="mt-1 font-serif text-[1.75rem] font-semibold leading-tight text-ink sm:text-[2rem]">{SUPPLIER.name}</p>
            <address className="mt-1.5 text-sm not-italic leading-relaxed text-ink-soft">
              {SUPPLIER.address}, {SUPPLIER.cityLine}
              <br />
              {SUPPLIER.phone} · {SUPPLIER.email}
            </address>
          </div>
          <div className="text-left sm:text-right">
            <h1 className="text-4xl font-semibold leading-none text-wine">Reorder Sheet</h1>
            <p className="tabular mt-1.5 text-sm font-medium text-ink">{formatDate(DEMO_TODAY)}</p>
            <p className="mt-0.5 text-sm text-ink-soft">{COMPANY.name}</p>
          </div>
        </header>

        <p className="mt-5 text-sm text-ink-soft">
          Items at or below their reorder point. The suggested quantity restocks each item to {RESTOCK_MULTIPLE} times its reorder point.
        </p>

        {rows.length === 0 ? (
          <p className="mt-8 rounded-lg border border-dashed border-blush-deep px-4 py-8 text-center text-sm text-ink-soft">Nothing is at or below its reorder point.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Items to reorder</caption>
              <thead>
                <tr className="border-b border-ink/30 text-left text-[0.65rem] uppercase tracking-[0.14em] text-ink-soft">
                  <th scope="col" className="py-2 pr-3 font-medium">Item</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">On hand</th>
                  <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">Reorder at</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">Order</th>
                  <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">Avg cost</th>
                  <th scope="col" className="py-2 pl-2 text-right font-medium">Est. cost</th>
                </tr>
              </thead>
              {categories.map((c) => (
                <tbody key={c} className="break-inside-avoid">
                  <tr>
                    <th colSpan={6} scope="colgroup" className="pb-1 pt-4 text-left font-serif text-base font-semibold text-wine">{c}</th>
                  </tr>
                  {rows.filter((r) => r.category === c).map((r) => (
                    <tr key={r.itemId} className="border-b border-blush-deep/70">
                      <td className="py-2 pr-3 align-top">
                        <span className="font-medium">{r.name}</span>
                        <span className="block text-xs text-ink-soft">{r.sku}</span>
                      </td>
                      <td className="tabular px-2 py-2 text-right align-top">{formatNumber(r.onHand)}</td>
                      <td className="tabular hidden px-2 py-2 text-right align-top sm:table-cell">{formatNumber(r.reorderPoint)}</td>
                      <td className="tabular px-2 py-2 text-right align-top font-semibold">{formatNumber(r.suggestedQty)} <span className="font-normal text-ink-soft">{r.unit}</span></td>
                      <td className="tabular hidden px-2 py-2 text-right align-top sm:table-cell">{r.unitCostCents === null ? "No cost history" : formatMoney(r.unitCostCents)}</td>
                      <td className="tabular py-2 pl-2 text-right align-top">{r.lineCents === null ? <span className="text-ink-soft">{"–"}</span> : formatMoney(r.lineCents)}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
              <tfoot>
                <tr className="border-t-2 border-ink/40 font-semibold">
                  <td className="py-3 pr-3">{rows.length} {rows.length === 1 ? "item" : "items"} to order</td>
                  <td colSpan={4} className="hidden sm:table-cell" />
                  <td className="sm:hidden" colSpan={2} />
                  <td className="tabular py-3 pl-2 text-right" data-testid="reorder-total">{formatMoney(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {unpriced > 0 && (
          <p className="mt-3 text-sm text-ink-soft">
            {unpriced} {unpriced === 1 ? "item has" : "items have"} no cost history yet, so the estimate above leaves {unpriced === 1 ? "it" : "them"} out. Ask the supplier for a quote.
          </p>
        )}
        {heldBack.length > 0 && (
          <p className="no-print mt-3 text-sm text-ink-soft">
            Left off because they are marked do not reorder: {heldBack.map((i) => i.name).join(", ")}.
          </p>
        )}
      </article>
    </div>
  );
}
