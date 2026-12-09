import type { Metadata } from "next";
import { Suspense } from "react";
import { MaterialsExplorer } from "@/components/materials/MaterialsExplorer";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Materials & Pricing" };

export default function MaterialsPage() {
  return (
    <>
      <PageHeader title="Materials & Pricing" subtitle="Summit Supply Co. price list and inventory." />
      <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading materials…</p>}>
        <MaterialsExplorer />
      </Suspense>
    </>
  );
}
