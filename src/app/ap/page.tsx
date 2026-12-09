import type { Metadata } from "next";
import { Suspense } from "react";
import { ApReports } from "@/components/ap/ApReports";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "AP / Payroll" };

export default function ApPage() {
  return (
    <>
      <PageHeader title="AP / Payroll" subtitle="Open invoices by contractor and what is due this pay week." />
      {/* useSearchParams needs a Suspense boundary in a static export. */}
      <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading reports…</p>}>
        <ApReports />
      </Suspense>
    </>
  );
}
