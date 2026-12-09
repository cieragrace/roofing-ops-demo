import type { Metadata } from "next";
import { PmPerformanceReport } from "@/components/reports/PmPerformanceReport";
import { ReportNav } from "@/components/reports/ReportNav";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "PM performance" };

export default function Page() {
  return (
    <>
      <PageHeader title="PM performance" subtitle="Jobs, squares, average contract and repair share per project manager." backHref="/reports/" backLabel="Reports" />
      <ReportNav />
      <PmPerformanceReport />
    </>
  );
}
