import type { Metadata } from "next";
import { Suspense } from "react";
import { InventoryHeader } from "@/components/inventory/InventoryHeader";
import { MaterialCosts } from "@/components/materials/MaterialCosts";

export const metadata: Metadata = { title: "Material Costs | Inventory & Material Costs" };

export default function MaterialsPage() {
  return (
    <>
      <InventoryHeader tab="costs" subtitle="Summit Supply Co. material costs, linked to what is on the shelf." />
      <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading material costs…</p>}>
        <MaterialCosts />
      </Suspense>
    </>
  );
}
