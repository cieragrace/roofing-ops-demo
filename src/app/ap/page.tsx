import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ComingSoon } from "@/components/ui/ComingSoon";

// Placeholder: the section agent replaces this file.
export const metadata: Metadata = { title: "AP / Payroll" };

export default function ApPage() {
  return (
    <>
      <PageHeader title="AP / Payroll" subtitle="Open invoices by contractor and what is due this pay week." />
      <ComingSoon />
    </>
  );
}
