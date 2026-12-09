import type { Metadata } from "next";
import { ReportsHub } from "@/components/reports/ReportsHub";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <>
      <PageHeader title="Reports" subtitle="Production, performance, payouts and permit audit. Every number opens its list." />
      <ReportsHub />
    </>
  );
}
