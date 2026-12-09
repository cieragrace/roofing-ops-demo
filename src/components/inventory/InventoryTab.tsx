"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Card } from "@/components/ui/Card";
import { StatTile } from "@/components/ui/StatTile";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInventory, getInventorySummary } from "@/lib/db/queries";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { INPUT } from "@/components/orders/fields";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CountPanel } from "./CountPanel";
import { LogMovePanel } from "./LogMovePanel";
import { RecentMoves } from "./RecentMoves";
import { StockList } from "./StockList";
import { StockValue } from "./StockValue";

type Filter = "all" | "low" | "unpriced";
const FILTER_LABELS: Record<Filter, string> = { all: "All items", low: "Low stock", unpriced: "Unpriced items" };

/** `/inventory/` with the current filter, view and category. Filters live in the URL so each tile is a link. */
function href(p: { filter?: Filter; view?: "value"; category?: string }): string {
  const q = new URLSearchParams();
  if (p.filter && p.filter !== "all") q.set("filter", p.filter);
  if (p.view) q.set("view", p.view);
  if (p.category) q.set("category", p.category);
  const s = q.toString();
  return s ? `/inventory/?${s}` : "/inventory/";
}

/** Classes added to the linked row (written out here so Tailwind keeps them). */
const FLASH = ["bg-champagne", "px-1", "py-0.5"];

const VIEW_LINK = "inline-flex min-h-11 items-center border-b-2 px-0.5 text-sm font-medium";

/** The Inventory tab: summary tiles, stock list or stock value, and recent moves. */
export function InventoryTab() {
  const uid = useId();
  const params = useSearchParams();
  const rawFilter = params.get("filter");
  const filter: Filter = rawFilter === "low" || rawFilter === "unpriced" ? rawFilter : "all";
  const view = params.get("view") === "value" ? "value" : "stock";
  const category = params.get("category") ?? "";
  const [search, setSearch] = useState("");
  const [panel, setPanel] = useState<"move" | "count" | null>(() => (params.get("panel") === "move" ? "move" : null));
  const [countItem, setCountItem] = useState<string | null>(null);
  // Bumped on every row Count click, so the panel restarts on that item even when it was the last one opened.
  const [countNonce, setCountNonce] = useState(0);

  const summary = useQuery(getInventorySummary, []);
  const items = useQuery(getInventory, []);

  // A link such as /inventory/#inv-sealant scrolls to that row once the list has rendered.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    // Row ids appear in both the table and the phone card; use the one that is showing.
    const el = [...document.querySelectorAll<HTMLElement>(`[id="${CSS.escape(id)}"]`)].find((e) => e.offsetParent !== null) ?? document.getElementById(id);
    if (el) {
      el.scrollIntoView({ block: "center" });
      if (id.startsWith("inv-")) el.classList.add(...FLASH);
    }
  }, []);

  const q = search.trim().toLowerCase();
  const visible = items.filter(
    (i) =>
      (filter === "all" || (filter === "low" ? i.low : i.unpriced)) &&
      (!category || i.category === category) &&
      (!q || `${i.name} ${i.sku} ${i.location}`.toLowerCase().includes(q)),
  );
  const narrowed = filter !== "all" || !!category || !!q;

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
        <StatTile label="Items" value={formatNumber(summary.items)} hint="Shelved in the warehouse" href={href({})} />
        <StatTile label="Low stock" value={formatNumber(summary.low)} hint="At or below reorder point" href={href({ filter: "low" })} />
        <StatTile label="Stock value" value={formatMoney(summary.valueCents, { cents: false })} hint="On hand at average cost paid" href={href({ view: "value" })} />
        <StatTile label="Unpriced" value={formatNumber(summary.unpriced)} hint="No cost history yet" href={href({ filter: "unpriced" })} />
      </div>

      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <Button onClick={() => setPanel(panel === "move" ? null : "move")} aria-expanded={panel === "move"}>Log a move</Button>
        <Button variant="secondary" onClick={() => { setCountItem(null); setPanel(panel === "count" ? null : "count"); }} aria-expanded={panel === "count"}>Count adjustment</Button>
        <ButtonLink href="/inventory/reorder/" variant="secondary">Reorder sheet</ButtonLink>
      </div>
      {panel === "move" && <LogMovePanel initialJobId={params.get("job")} onClose={() => setPanel(null)} />}
      {panel === "count" && <CountPanel key={`${countItem ?? "none"}-${countNonce}`} initialItemId={countItem} onClose={() => setPanel(null)} />}

      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-blush-deep">
        <div className="flex gap-6" role="group" aria-label="Inventory view">
          <Link href={href({ filter, category })} replace scroll={false} aria-current={view === "stock" ? "true" : undefined} className={cn(VIEW_LINK, view === "stock" ? "border-wine text-wine" : "border-transparent text-ink-soft hover:text-wine")}>
            Stock list
          </Link>
          <Link href={href({ view: "value" })} replace scroll={false} aria-current={view === "value" ? "true" : undefined} className={cn(VIEW_LINK, view === "value" ? "border-wine text-wine" : "border-transparent text-ink-soft hover:text-wine")}>
            Stock value
          </Link>
        </div>
      </div>

      {view === "value" ? (
        <StockValue categoryHref={(c) => href({ category: c })} />
      ) : (
        <>
          <Card padding="sm" className="mb-4">
            <form onSubmit={(e) => e.preventDefault()} role="search">
              <label htmlFor={`${uid}-q`} className="mb-1 block text-xs font-medium uppercase tracking-[0.14em] text-ink-soft">Search stock</label>
              <input id={`${uid}-q`} type="search" className={INPUT} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, SKU or location" />
            </form>
          </Card>
          <p className="mb-3 px-1 text-sm text-ink-soft" aria-live="polite">
            <strong className="font-semibold text-ink">{visible.length}</strong> of {items.length} items
            {filter !== "all" && <>, {FILTER_LABELS[filter].toLowerCase()} only</>}
            {category && <>, {category}</>}
            {narrowed && (
              <Link href="/inventory/" replace scroll={false} onClick={() => setSearch("")} className="ml-3 font-medium text-wine hover:underline">
                Show all stock
              </Link>
            )}
          </p>
          {visible.length === 0 ? (
            <p className="rounded-lg border border-dashed border-blush-deep px-4 py-8 text-center text-sm text-ink-soft">No items match.</p>
          ) : (
            <StockList items={visible} onCount={(i) => {
                setCountItem(i.itemId);
                setCountNonce((n) => n + 1);
                setPanel("count");
                requestAnimationFrame(() => document.getElementById("count-panel")?.scrollIntoView({ block: "start" }));
              }} />
          )}
        </>
      )}

      <div className="mt-8">
        <RecentMoves />
      </div>
    </>
  );
}
