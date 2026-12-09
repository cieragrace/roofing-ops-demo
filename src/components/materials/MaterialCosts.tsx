"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { SUPPLIER } from "@/data/company";
import { Card } from "@/components/ui/Card";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInventory, getPriceList } from "@/lib/db/queries";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

const FIELD = "mt-1 block h-11 w-full rounded-lg border border-blush-deep bg-cream px-3 text-[0.95rem] font-normal normal-case tracking-normal text-ink";
const LABEL = "text-xs font-medium uppercase tracking-[0.14em] text-ink-soft";
// Phone: two lines (name + price, then muted details + stock). From 640px: one table-like row.
const ROW =
  "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 border-b border-blush-deep/70 px-4 py-2.5 last:border-b-0 target:bg-champagne/50 sm:items-center sm:gap-y-1 sm:px-6 sm:py-3.5";
const COLS = "sm:grid-cols-[minmax(0,3fr)_6rem_5rem_7rem_9rem]";

/** Material costs: the supplier price list, with each item linked to its stock on the Inventory tab. */
export function MaterialCosts() {
  const uid = useId();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const items = useQuery(getPriceList, []);
  const stock = useQuery((db) => new Map(getInventory(db).map((r) => [r.itemId, r])), []);
  const categories = [...new Set(items.map((i) => i.category))];
  const lowCount = [...stock.values()].filter((r) => r.low).length;

  const q = search.trim().toLowerCase();
  const visible = items.filter((i) => (!category || i.category === category) && (!q || `${i.name} ${i.sku}`.toLowerCase().includes(q)));
  const groups = categories.map((c) => ({ category: c, rows: visible.filter((i) => i.category === c) })).filter((g) => g.rows.length);
  const filtered = !!category || !!q;

  return (
    <>
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile label="Items priced" value={formatNumber(items.length)} hint={`${categories.length} categories`} href="/materials/#price-list" />
        <StatTile label="Low stock" value={formatNumber(lowCount)} hint="At or below reorder point" href="/inventory/?filter=low" />
        <StatTile label="Supplier" value={SUPPLIER.name} hint={`Costs dated ${formatDate(SUPPLIER.priceListDate)}`} href="/materials/#price-list" className="[&_p:nth-child(2)]:text-2xl sm:[&_p:nth-child(2)]:text-3xl" />
      </div>

      <Card padding="sm" className="mb-6">
        <form className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]" onSubmit={(e) => e.preventDefault()} role="search">
          <label htmlFor={`${uid}-q`} className={LABEL}>
            Search material costs
            <input id={`${uid}-q`} type="search" className={FIELD} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or SKU" />
          </label>
          <label htmlFor={`${uid}-c`} className={LABEL}>
            Category
            <select id={`${uid}-c`} className={FIELD} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        </form>
      </Card>

      <p className="mb-3 px-1 text-sm text-ink-soft" aria-live="polite">
        <strong className="font-semibold text-ink">{visible.length}</strong> of {items.length} items
        {filtered && (
          <button type="button" className="-my-2 ml-3 inline-flex min-h-10 items-center px-1 font-medium text-wine hover:underline" onClick={() => { setSearch(""); setCategory(""); }}>
            Clear search
          </button>
        )}
      </p>

      <h2 id="price-list" className="sr-only">Material costs</h2>
      <div className="space-y-6">
        {groups.length === 0 && <p className="rounded-lg border border-dashed border-blush-deep px-4 py-8 text-center text-sm text-ink-soft">No items match.</p>}
        {groups.map((g) => (
          <Card key={g.category} title={g.category} padding="none" className="scroll-mt-20 overflow-hidden">
            <div className={cn("hidden gap-x-4 border-y border-blush-deep px-6 py-2 text-[0.68rem] uppercase tracking-[0.14em] text-ink-soft sm:grid", COLS)}>
              <span>Item</span><span>SKU</span><span>Unit</span><span className="text-right">Cost</span><span className="text-right">Stock</span>
            </div>
            {g.rows.map((i) => {
              const row = stock.get(i.id);
              return (
                <div key={i.id} id={`price-${i.id}`} className={cn(ROW, COLS, "scroll-mt-20")}>
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{i.name}</p>
                    {i.coverage && <p className="hidden text-xs text-ink-soft sm:block">{i.coverage}</p>}
                  </div>
                  <p className="order-2 min-w-0 truncate text-sm text-ink-soft sm:order-none">
                    {i.sku}
                    {i.coverage && <span className="sm:hidden"> · {i.coverage}</span>}
                  </p>
                  <p className="hidden text-sm text-ink-soft sm:block">per {i.unit}</p>
                  <p className="tabular order-1 text-right text-sm text-ink sm:order-none">
                    {formatMoney(i.priceCents)}
                    <span className="text-ink-soft sm:hidden"> per {i.unit}</span>
                  </p>
                  <p className="order-3 text-right text-sm sm:order-none">
                    {row ? (
                      <>
                        {row.low && <span className="mr-2 text-xs text-gold-deep">Low</span>}
                        <Link href={`/inventory/#${row.id}`} className="-my-2 inline-block py-2 font-medium text-wine hover:underline">
                          {formatNumber(row.onHand)} on hand
                        </Link>
                      </>
                    ) : (
                      <span className="text-ink-soft">Special order</span>
                    )}
                  </p>
                </div>
              );
            })}
          </Card>
        ))}
      </div>
    </>
  );
}
