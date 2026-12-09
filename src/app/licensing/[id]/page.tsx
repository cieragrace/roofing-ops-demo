import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ComingSoon } from "@/components/ui/ComingSoon";
import { municipalities } from "@/data/municipalities";

// Placeholder: the section agent replaces this file.
// Keep generateStaticParams reading the TS seed data (static export); render a
// client component that queries the database by id (see src/app/jobs/[id]/page.tsx).
export const metadata: Metadata = { title: "Municipality" };
export const dynamicParams = false;

export function generateStaticParams() {
  return municipalities.map((row) => ({ id: row.id }));
}

export default async function MunicipalityPage({ params }: PageProps<"/licensing/[id]">) {
  const { id } = await params;
  return (
    <>
      <PageHeader title="Municipality" subtitle={`Record ${id}`} backHref="/licensing/" backLabel="Licensing" />
      <ComingSoon />
    </>
  );
}
