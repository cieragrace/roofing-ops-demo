import type { Metadata } from "next";
import { ComplianceReport } from "@/components/reports/ComplianceReport";
import { ReportNav } from "@/components/reports/ReportNav";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Contractor compliance" };

export default function Page() {
  return (
    <>
      <PageHeader title="Contractor compliance" subtitle="Expiring, expired and missing documents. Select a row to open the contractor." backHref="/reports/" backLabel="Reports" />
      <ReportNav />
      <ComplianceReport />
    </>
  );
}
