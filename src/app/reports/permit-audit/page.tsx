import type { Metadata } from "next";
import { PermitAuditReport } from "@/components/reports/PermitAuditReport";
import { ReportNav } from "@/components/reports/ReportNav";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Permit audit" };

export default function Page() {
  return (
    <>
      <PageHeader title="Permit audit" subtitle="Jobs missing a permit or inspection, and coverage by municipality." backHref="/reports/" backLabel="Reports" />
      <ReportNav />
      <PermitAuditReport />
    </>
  );
}
