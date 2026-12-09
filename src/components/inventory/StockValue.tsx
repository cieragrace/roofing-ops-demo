"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInventorySummary, getStockValueByCategory, type StockValueRow } from "@/lib/db/queries";
import { formatMoney, formatNumber } from "@/lib/format";
import { Dot } from "./ui";

const columns: Column<StockValueRow>[] = [
  { key: "category", header: "Category", primary: true, cell: (r) => r.category },
  { key: "items", header: "Items", align: "right", mobile: "meta", mobileLabel: false, cell: (r) => `${formatNumber(r.items)} items` },
  { key: "qty", header: "Qty on hand", align: "right", mobile: "meta", mobileLabel: false, cell: (r) => `${formatNumber(r.qty)} units` },
  { key: "pricing", header: "Pricing", mobile: "aside", cell: (r) => (r.unpriced ? <Dot tone="gold">{r.unpriced} unpriced</Dot> : <span className="text-xs text-ink-soft">Fully priced</span>) },
  { key: "value", header: "Value", align: "right", mobile: "trailing", mobileLabel: false, cell: (r) => formatMoney(r.valueCents, { cents: false }) },
];

/** Quantity and dollars per category. Unpriced items count in quantity but not in value, so the value is flagged as understated. */
export function StockValue({ categoryHref }: { categoryHref: (category: string) => string }) {
  const rows = useQuery(getStockValueByCategory, []);
  const total = useQuery(getInventorySummary, []);
  const qty = rows.reduce((n, r) => n + r.qty, 0);
  return (
    <Card title="Stock value" padding="none" className="overflow-hidden">
      <DataTable
        caption="Stock value by category"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.category}
        rowHref={(r) => categoryHref(r.category)}
        footer={{
          category: "Total",
          items: `${formatNumber(total.items)} items`,
          qty: `${formatNumber(qty)} units`,
          pricing: total.unpriced ? <Dot tone="gold">{total.unpriced} unpriced</Dot> : null,
          value: formatMoney(total.valueCents, { cents: false }),
        }}
      />
      {total.unpriced > 0 && (
        <p className="border-t border-blush-deep/70 px-4 py-3 text-sm text-ink-soft sm:px-6">
          {total.unpriced} {total.unpriced === 1 ? "item has" : "items have"} no cost history yet, so the total is understated.{" "}
          <Link href="/inventory/?filter=unpriced" className="font-medium text-wine hover:underline">Show unpriced items</Link>
        </p>
      )}
    </Card>
  );
}
