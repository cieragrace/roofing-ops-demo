import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ComingSoon } from "@/components/ui/ComingSoon";
import { contractors } from "@/data/contractors";

// Placeholder: the section agent replaces this file.
// Keep generateStaticParams reading the TS seed data (static export); render a
// client component that queries the database by id (see src/app/jobs/[id]/page.tsx).
export const metadata: Metadata = { title: "Contractor" };
export const dynamicParams = false;

export function generateStaticParams() {
  return contractors.map((row) => ({ id: row.id }));
}

export default async function ContractorPage({ params }: PageProps<"/contractors/[id]">) {
  const { id } = await params;
  return (
    <>
      <PageHeader title="Contractor" subtitle={`Record ${id}`} backHref="/contractors/" backLabel="Contractors" />
      <ComingSoon />
    </>
  );
}
