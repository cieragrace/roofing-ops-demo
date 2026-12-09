"use client";

import { cn } from "@/lib/cn";
import { formatMoney, formatPercent } from "@/lib/format";
import { SMART_ORDER_RULES, type SmartOrder, type SmartOrderLineKey } from "@/lib/smart-order";
import { NumberInput } from "./fields";

interface Props {
  order: SmartOrder;
  /** Set a typed quantity, or pass null to go back to the calculated one. */
  onQty: (key: SmartOrderLineKey, qty: number | null) => void;
}

const HEAD = "py-2 text-[0.65rem] font-medium uppercase tracking-[0.14em] text-ink-soft";

/** The live order: one row per material with its rule, an editable quantity and the amount. */
export function OrderLinesTable({ order, onQty }: Props) {
  if (!order.lines.length) {
    return <p className="rounded-lg border border-dashed border-blush-deep px-4 py-8 text-center text-sm text-ink-soft">Enter the roof size and measurements to build the order.</p>;
  }
  return (
    <div>
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Material order lines</caption>
        <thead>
          <tr className="border-b border-ink/30 text-left">
            <th scope="col" className={cn(HEAD, "pr-2")}>Item and rule</th>
            <th scope="col" className={cn(HEAD, "px-2 text-right")}>Qty</th>
            <th scope="col" className={cn(HEAD, "hidden px-2 text-right sm:table-cell")}>Unit price</th>
            <th scope="col" className={cn(HEAD, "pl-2 text-right")}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((l) => (
            <tr key={l.key} data-line={l.key} className="border-b border-blush-deep/70 align-top">
              <td className="py-2.5 pr-2">
                <span className="font-medium text-ink">{l.description}</span>
                {l.flag && <span className="block text-xs font-medium text-gold-deep sm:ml-2 sm:inline">{l.flag}</span>}
                <span className="mt-0.5 block text-xs leading-snug text-ink-soft">{l.basis}</span>
              </td>
              <td className="px-2 py-2 text-right">
                <span className="inline-flex items-center justify-end gap-1.5">
                  <NumberInput
                    ariaLabel={`Quantity, ${l.description}`}
                    value={l.qty}
                    max={SMART_ORDER_RULES.maxQty}
                    onChange={(n) => onQty(l.key, Math.round(n) === l.autoQty ? null : Math.round(n))}
                    className={cn("tabular h-10 w-[4.25rem] rounded-lg border bg-white px-2 text-right text-ink focus:border-wine", l.edited ? "border-gold-deep" : "border-blush-deep")}
                  />
                  <span className="hidden w-12 text-left text-xs text-ink-soft sm:inline">{l.unit}</span>
                </span>
                <span className="block text-xs text-ink-soft sm:hidden">{l.unit}</span>
                {l.edited && (
                  <span className="mt-0.5 block text-xs leading-snug text-gold-deep">
                    edited{" "}
                    <button
                      type="button"
                      className="whitespace-nowrap font-medium text-wine underline underline-offset-2"
                      onClick={() => onQty(l.key, null)}
                      aria-label={`Reset ${l.description} to ${l.autoQty}`}
                    >
                      reset to {l.autoQty}
                    </button>
                  </span>
                )}
              </td>
              <td className="tabular hidden px-2 py-2.5 pt-4 text-right sm:table-cell">{formatMoney(l.unitCents)}</td>
              <td className="tabular py-2.5 pl-2 pt-4 text-right">{formatMoney(l.amountCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Materials, tax, delivery and the order total. */
export function OrderTotalsList({ order, delivery }: { order: SmartOrder; delivery: boolean }) {
  const t = order.totals;
  return (
    <dl className="ml-auto w-full max-w-sm text-sm">
      <Row label="Materials subtotal" value={t.materialsCents} />
      <Row label={`Sales tax (${formatPercent(order.taxBp / 10000, order.taxBp % 100 ? 1 : 0)})`} value={t.taxCents} />
      <Row label={delivery ? "Delivery fee" : "Delivery (will call)"} value={t.deliveryCents} />
      <div className="mt-1 flex items-baseline justify-between border-t-2 border-wine pt-2">
        <dt className="font-medium">Order total</dt>
        <dd className="tabular font-serif text-3xl font-semibold text-wine" data-testid="order-total">{formatMoney(t.totalCents)}</dd>
      </div>
    </dl>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-4 py-1">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="tabular">{formatMoney(value)}</dd>
    </div>
  );
}
