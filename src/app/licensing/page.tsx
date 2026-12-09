import type { Metadata } from "next";
import { Suspense } from "react";
import { LicensingOverview } from "@/components/licensing/LicensingOverview";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Licensing, Permits & Codes" };

export default function LicensingPage() {
  return (
    <>
      <PageHeader title="Licensing, Permits & Codes" subtitle="Licenses, permit steps and inspections by municipality." />
      {/* useSearchParams needs a Suspense boundary in a static export. */}
      <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading licenses…</p>}>
        <LicensingOverview />
      </Suspense>
    </>
  );
}
