import type { Metadata } from "next";
import { ProductionReport } from "@/components/reports/ProductionReport";
import { ReportNav } from "@/components/reports/ReportNav";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Production by month" };

export default function Page() {
  return (
    <>
      <PageHeader title="Production by month" subtitle="Roofs built each month. Select a month to see its jobs." backHref="/reports/" backLabel="Reports" />
      <ReportNav />
      <ProductionReport />
    </>
  );
}
