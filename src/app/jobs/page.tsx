import type { Metadata } from "next";
import { Suspense } from "react";
import { JobsExplorer } from "@/components/jobs/JobsExplorer";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Jobs" };

export default function JobsPage() {
  return (
    <>
      <PageHeader title="Jobs" subtitle="Every roof this year. Filter by project manager, type, stage or municipality." />
      {/* useSearchParams needs a Suspense boundary in a static export. */}
      <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading jobs…</p>}>
        <JobsExplorer />
      </Suspense>
    </>
  );
}
