import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductionSummary } from "@/components/production/ProductionSummary";

export const metadata: Metadata = { title: "Production Summary" };

export default function ProductionPage() {
  return (
    // useSearchParams (?period=) needs a Suspense boundary in a static export.
    <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading the production summary…</p>}>
      <ProductionSummary />
    </Suspense>
  );
}
