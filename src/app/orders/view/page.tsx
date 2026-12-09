import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionOrder } from "@/components/orders/SessionOrder";

export const metadata: Metadata = { title: "Material Order" };

// Orders saved in the session have ids that do not exist at build time, so they
// cannot have a page of their own in a static export. This one page reads ?id=.
export default function ViewOrderPage() {
  return (
    <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading the order…</p>}>
      <SessionOrder />
    </Suspense>
  );
}
