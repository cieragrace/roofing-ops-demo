import type { Metadata } from "next";
import { PayoutsReport } from "@/components/reports/PayoutsReport";
import { ReportNav } from "@/components/reports/ReportNav";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Contractor payouts" };

export default function Page() {
  return (
    <>
      <PageHeader title="Contractor payouts" subtitle="Paid and due by contractor. Select a contractor for their invoices." backHref="/reports/" backLabel="Reports" />
      <ReportNav />
      <PayoutsReport />
    </>
  );
}
