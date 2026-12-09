"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { SUPPLIER } from "@/data/company";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInventory, getPriceList, type InventoryItemRow } from "@/lib/db/queries";
import { formatDateShort, formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

const FIELD = "mt-1 block h-11 w-full rounded-lg border border-blush-deep bg-cream px-3 text-[0.95rem] font-normal normal-case tracking-normal text-ink";
const LABEL = "text-xs font-medium uppercase tracking-[0.14em] text-ink-soft";
// Phone: two lines (name + amount, then muted details + stock). From 640px: one table-like row.
const ROW =
  "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 border-b border-blush-deep/70 px-4 py-2.5 last:border-b-0 target:bg-champagne/50 sm:items-center sm:gap-y-1 sm:px-6 sm:py-3.5";
const PRICE_COLS = "sm:grid-cols-[minmax(0,3fr)_6rem_5rem_7rem_8rem]";
// Reorder point and the price-list link join from 1024px, where there is room for them.
const STOCK_COLS = "sm:grid-cols-[minmax(0,3fr)_6rem_6rem_6rem] lg:grid-cols-[minmax(0,3fr)_8rem_6rem_6rem_6rem_6rem]";

/** Price list and inventory for the one supplier. `?stock=low` limits both lists to low stock. */
export function MaterialsExplorer() {
  const uid = useId();
  const lowOnly = useSearchParams().get("stock") === "low";
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const items = useQuery(getInventory, []);
  const coverage = useQuery((db) => new Map(getPriceList(db).map((p) => [p.id, p.coverage])), []);
  const categories = [...new Set(items.map((i) => i.category))];
  const lowCount = items.filter((i) => i.low).length;

  const q = search.trim().toLowerCase();
  const visible = items.filter(
    (i) => (!lowOnly || i.low) && (!category || i.category === category) && (!q || `${i.name} ${i.sku}`.toLowerCase().includes(q)),
  );
  const groups = categories.map((c) => ({ category: c, rows: visible.filter((i) => i.category === c) })).filter((g) => g.rows.length);
  const filtered = lowOnly || !!category || !!q;

  return (
    <>
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile label="Items" value={formatNumber(items.length)} hint={`${categories.length} categories`} href="/materials/#price-list" />
        <StatTile label="Low stock" value={formatNumber(lowCount)} hint="At or below reorder point" href="/materials/?stock=low#inventory" />
        <StatTile label="Supplier" value={SUPPLIER.name} hint={`Price list dated ${formatDateShort(SUPPLIER.priceListDate)}`} href="/materials/#price-list" className="[&_p:nth-child(2)]:text-2xl sm:[&_p:nth-child(2)]:text-3xl" />
      </div>

      <Card padding="sm" className="mb-6">
        <form className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_auto]" onSubmit={(e) => e.preventDefault()} role="search">
          <label htmlFor={`${uid}-q`} className={LABEL}>
            Search items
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
          <div className="flex items-end gap-4 pb-2.5 text-sm">
            <Link href={lowOnly ? "/materials/" : "/materials/?stock=low"} replace scroll={false} className="font-medium text-wine hover:underline">
              {lowOnly ? "Show all stock" : "Low stock only"}
            </Link>
          </div>
        </form>
      </Card>

      <p className="mb-3 px-1 text-sm text-ink-soft" aria-live="polite">
        <strong className="font-semibold text-ink">{visible.length}</strong> of {items.length} items{lowOnly && ", low stock only"}
        {filtered && (
          <button type="button" className="ml-3 font-medium text-wine hover:underline" onClick={() => { setSearch(""); setCategory(""); }}>
            Clear search
          </button>
        )}
      </p>

      <h2 id="price-list" className="sr-only">Price list</h2>
      <div className="mb-8 space-y-6">
        {groups.length === 0 && <p className="rounded-lg border border-dashed border-blush-deep px-4 py-8 text-center text-sm text-ink-soft">No items match.</p>}
        {groups.map((g) => (
          <Card key={g.category} title={g.category} padding="none" className="scroll-mt-20 overflow-hidden">
            <div className={cn("hidden gap-x-4 border-y border-blush-deep px-6 py-2 text-[0.68rem] uppercase tracking-[0.14em] text-ink-soft sm:grid", PRICE_COLS)}>
              <span>Item</span><span>SKU</span><span>Unit</span><span className="text-right">Price</span><span className="text-right">Stock</span>
            </div>
            {g.rows.map((i) => (
              <div key={i.id} id={`price-${i.itemId}`} className={cn(ROW, PRICE_COLS, "scroll-mt-20")}>
                <div className="min-w-0">
                  <p className="font-medium text-ink">{i.name}</p>
                  {coverage.get(i.itemId) && <p className="hidden text-xs text-ink-soft sm:block">{coverage.get(i.itemId)}</p>}
                </div>
                <p className="order-2 min-w-0 truncate text-sm text-ink-soft sm:order-none">
                  {i.sku}
                  {coverage.get(i.itemId) && <span className="sm:hidden"> · {coverage.get(i.itemId)}</span>}
                </p>
                <p className="hidden text-sm text-ink-soft sm:block">per {i.unit}</p>
                <p className="tabular order-1 text-right text-sm text-ink sm:order-none">
                  {formatMoney(i.priceCents)}
                  <span className="text-ink-soft sm:hidden"> per {i.unit}</span>
                </p>
                <p className="order-3 text-right text-sm sm:order-none">
                  {i.low && <span className="mr-2 text-xs text-gold-deep">Low</span>}
                  <Link href={`/materials/#${i.id}`} className="font-medium text-wine hover:underline">
                    {formatNumber(i.onHand)} on hand
                  </Link>
                </p>
              </div>
            ))}
          </Card>
        ))}
      </div>

      <Card id="inventory" title="Inventory" padding="none" className="scroll-mt-20 overflow-hidden"
        action={lowOnly && <Link href="/materials/#inventory" replace scroll={false} className="text-sm font-medium text-wine hover:underline">Show all stock</Link>}>
        <div className={cn("hidden gap-x-4 border-y border-blush-deep px-6 py-2 text-[0.68rem] uppercase tracking-[0.14em] text-ink-soft sm:grid", STOCK_COLS)}>
          <span>Item</span><span>Location</span><span className="text-right">On hand</span><span className="hidden text-right lg:block">Reorder at</span><span>Status</span><span className="hidden text-right lg:block">Price</span>
        </div>
        {visible.length === 0 && <p className="px-6 py-8 text-center text-sm text-ink-soft">No items match.</p>}
        {visible.map((i) => <InventoryRow key={i.id} item={i} />)}
      </Card>
    </>
  );
}

function InventoryRow({ item: i }: { item: InventoryItemRow }) {
  return (
    <div id={i.id} className={cn(ROW, STOCK_COLS, "scroll-mt-20")}>
      <div className="min-w-0">
        <p className="font-medium text-ink">{i.name}</p>
        <p className="hidden text-xs text-ink-soft sm:block">{i.sku} · counted {formatDateShort(i.lastCounted)}</p>
      </div>
      <p className="order-2 min-w-0 truncate text-sm text-ink-soft sm:order-none">
        <span className="sm:hidden">{i.sku} · </span>
        {i.location}
        <span className="sm:hidden"> · reorder at {formatNumber(i.reorderPoint)}</span>
      </p>
      <p className={cn("tabular order-1 text-right text-sm sm:order-none", i.low ? "font-semibold text-wine" : "text-ink")}>
        {formatNumber(i.onHand)} {i.unit}
      </p>
      <p className="tabular hidden text-right text-sm text-ink-soft lg:block">{formatNumber(i.reorderPoint)}</p>
      <div className="order-3 justify-self-end sm:order-none sm:justify-self-auto">
        <StatusBadge status={i.low ? "low" : "ok"} />
      </div>
      <p className="hidden text-right text-sm lg:block">
        <Link href={`/materials/#price-${i.itemId}`} className="font-medium text-wine hover:underline">Price list</Link>
      </p>
    </div>
  );
}
