import { cn } from "@/lib/cn";
import { formatMoney, formatNumber } from "@/lib/format";
import { lineTotalCents } from "@/lib/selectors";
import { percentLabel } from "@/lib/smart-order";
import { unitLabel, type Bid, type BidGroup } from "./bid";

const GROUPS: BidGroup[] = ["Materials", "Labor", "Other"];

/** Live line-item table with group subtotals, overhead and profit, tax and grand total. */
export function BidSummary({ bid, print = false }: { bid: Bid; print?: boolean }) {
  const t = bid.totals;
  const subtotals: Record<BidGroup, number> = { Materials: t.materialsCents, Labor: t.laborCents, Other: t.otherCents };
  const head = "py-2 text-[0.65rem] font-medium uppercase tracking-[0.14em] text-ink-soft";
  if (!bid.lines.length) return <p className="rounded-lg border border-dashed border-blush-deep px-4 py-8 text-center text-sm text-ink-soft">Enter a quantity to start the bid.</p>;
  return (
    <div>
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Bid line items</caption>
        <thead>
          <tr className="border-b border-ink/30 text-left">
            <th scope="col" className={cn(head, "pr-2")}>Item</th>
            <th scope="col" className={cn(head, "px-2 text-right")}>Qty</th>
            <th scope="col" className={cn(head, "hidden px-2 text-right sm:table-cell")}>Unit price</th>
            <th scope="col" className={cn(head, "pl-2 text-right")}>Amount</th>
          </tr>
        </thead>
        {GROUPS.map((g) => {
          const rows = bid.lines.filter((l) => l.group === g);
          if (!rows.length) return null;
          return (
            <tbody key={g} className="break-inside-avoid">
              <tr>
                <th colSpan={3} scope="colgroup" className="pb-1 pt-4 text-left font-serif text-lg font-semibold text-wine">{g}</th>
                <td className="hidden sm:table-cell" />
              </tr>
              {rows.map((l) => (
                <tr key={l.id} className="border-b border-blush-deep/70 align-top">
                  <td className="py-2 pr-2">{l.description}</td>
                  <td className="tabular px-2 py-2 text-right">{formatNumber(l.qty, l.qty % 1 ? 1 : 0)} <span className="block text-ink-soft sm:inline">{unitLabel(l.unit, l.qty)}</span></td>
                  <td className="tabular hidden px-2 py-2 text-right sm:table-cell">{formatMoney(l.unitCents)}</td>
                  <td className="tabular py-2 pl-2 text-right">{formatMoney(lineTotalCents(l))}</td>
                </tr>
              ))}
              <tr>
                {/* The label spans to the amount column: two columns on phones, three once Unit price shows. */}
                <td colSpan={2} className="py-2 pr-2 text-right text-ink-soft sm:hidden">{g} subtotal</td>
                <td colSpan={3} className="hidden py-2 pr-2 text-right text-ink-soft sm:table-cell">{g} subtotal</td>
                <td className="tabular py-2 pl-2 text-right font-medium">{formatMoney(subtotals[g])}</td>
              </tr>
            </tbody>
          );
        })}
      </table>
      <dl className={cn("mt-4 ml-auto w-full break-inside-avoid text-sm", print ? "max-w-xs" : "max-w-sm")}>
        <Row label="Subtotal" value={t.subtotalCents} />
        <Row label={`Overhead and profit (${percentLabel(bid.overheadRate * 100)})`} value={t.overheadCents} />
        <Row label={`Sales tax on materials (${percentLabel(bid.taxRate * 100)})`} value={t.taxCents} />
        <div className="mt-1 flex items-baseline justify-between border-t-2 border-wine pt-2">
          <dt className="font-medium">Total</dt>
          <dd className="tabular font-serif text-3xl font-semibold text-wine" data-testid="bid-total">{formatMoney(t.totalCents)}</dd>
        </div>
      </dl>
    </div>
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
