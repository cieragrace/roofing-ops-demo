import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ComingSoon } from "@/components/ui/ComingSoon";
import { invoices } from "@/data/invoices";

// Placeholder: the section agent replaces this file.
// Keep generateStaticParams reading the TS seed data (static export); render a
// client component that queries the database by id (see src/app/jobs/[id]/page.tsx).
export const metadata: Metadata = { title: "Invoice" };
export const dynamicParams = false;

export function generateStaticParams() {
  return invoices.map((row) => ({ id: row.id }));
}

export default async function InvoicePage({ params }: PageProps<"/invoices/[id]">) {
  const { id } = await params;
  return (
    <>
      <PageHeader title="Invoice" subtitle={`Record ${id}`} backHref="/ap/" backLabel="AP / Payroll" />
      <ComingSoon />
    </>
  );
}
