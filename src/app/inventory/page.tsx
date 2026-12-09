import type { Metadata } from "next";
import { Suspense } from "react";
import { InventoryHeader } from "@/components/inventory/InventoryHeader";
import { InventoryTab } from "@/components/inventory/InventoryTab";

export const metadata: Metadata = { title: "Inventory & Material Costs" };

export default function InventoryPage() {
  return (
    <>
      <InventoryHeader tab="inventory" subtitle="Warehouse stock, what moves in and out, and what it is worth." />
      {/* useSearchParams (?filter=, ?view=) needs a Suspense boundary in a static export. */}
      <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading inventory…</p>}>
        <InventoryTab />
      </Suspense>
    </>
  );
}
