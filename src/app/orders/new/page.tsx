import type { Metadata } from "next";
import { Suspense } from "react";
import { NewSmartOrder } from "@/components/orders/NewSmartOrder";

export const metadata: Metadata = { title: "New Smart Order" };

export default function NewOrderPage() {
  return (
    // useSearchParams (?job=) needs a Suspense boundary in a static export.
    <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading the order form…</p>}>
      <NewSmartOrder />
    </Suspense>
  );
}
