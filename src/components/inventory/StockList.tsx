"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import type { InventoryItemRow } from "@/lib/db/queries";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Dot } from "./ui";

/** Stock grouped by category: on hand, reorder point, average cost paid and value. Rows carry `#inv-<itemId>` anchors. */
export function StockList({ items, onCount }: { items: InventoryItemRow[]; onCount: (item: InventoryItemRow) => void }) {
  const columns: Column<InventoryItemRow>[] = [
    {
      key: "name",
      header: "Item",
      primary: true,
      className: "whitespace-normal sm:w-[38%] lg:w-[31%]",
      cell: (i) => (
        <span id={i.id} className="scroll-mt-24 rounded">
          {i.name}
          {i.low && (
            <span className="ml-2 align-middle">
              <Dot tone="gold">{i.doNotReorder ? "Low, do not reorder" : "Low"}</Dot>
            </span>
          )}
        </span>
      ),
    },
    { key: "location", header: "Location", className: "hidden lg:table-cell lg:w-[10%]", mobile: "hidden", cell: (i) => <span className="text-ink-soft">{i.location}</span> },
    { key: "onHand", header: "On hand", align: "right", className: "sm:w-[17%] lg:w-[13%]", mobile: "aside", cell: (i) => <span data-item={i.itemId} data-onhand={i.onHand} className={cn("font-semibold", i.low ? "text-wine" : "text-ink")}>{formatNumber(i.onHand)} {i.unit}</span> },
    { key: "reorder", header: "Reorder at", align: "right", className: "sm:w-[14%] lg:w-[11%]", mobile: "meta", mobileLabel: "Reorder at", cell: (i) => formatNumber(i.reorderPoint) },
    {
      key: "cost",
      header: "Avg cost",
      align: "right",
      className: "sm:w-[14%] lg:w-[11%]",
      mobile: "meta",
      mobileLabel: false,
      cell: (i) => (i.unitCostCents === null ? <Dot tone="gold">No cost history</Dot> : formatMoney(i.unitCostCents)),
    },
    { key: "value", header: "Value", align: "right", className: "sm:w-[17%] sm:pr-6 lg:w-[13%] lg:pr-3", mobile: "trailing", mobileLabel: false, cell: (i) => (i.unpriced ? <span className="text-ink-soft">{"–"}</span> : formatMoney(i.valueCents)) },
    {
      key: "count",
      header: "",
      align: "right",
      className: "hidden lg:table-cell lg:w-[11%]",
      mobile: "hidden",
      cell: (i) => (
        <Button size="sm" variant="secondary" onClick={() => onCount(i)} aria-label={`Count ${i.name}`}>Count</Button>
      ),
    },
  ];

  const categories = [...new Set(items.map((i) => i.category))];
  return (
    <div className="space-y-6">
      {categories.map((c) => {
        const rows = items.filter((i) => i.category === c);
        return (
          <Card key={c} title={c} padding="none" className="overflow-hidden" action={<span className="pr-4 text-sm text-ink-soft sm:pr-6">{rows.length} {rows.length === 1 ? "item" : "items"}</span>}>
            <DataTable className="sm:[&_table]:table-fixed" caption={`${c} stock`} columns={columns} rows={rows} rowKey={(i) => i.itemId} />
          </Card>
        );
      })}
    </div>
  );
}
