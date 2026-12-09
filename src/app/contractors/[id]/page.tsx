import type { Metadata } from "next";
import { Suspense } from "react";
import { ContractorDetail } from "@/components/contractors/ContractorDetail";
import { contractors } from "@/data/contractors";

export const metadata: Metadata = { title: "Contractor" };
export const dynamicParams = false;

export function generateStaticParams() {
  return contractors.map((row) => ({ id: row.id }));
}

export default async function ContractorPage({ params }: PageProps<"/contractors/[id]">) {
  const { id } = await params;
  return (
    <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading contractor…</p>}>
      <ContractorDetail id={id} />
    </Suspense>
  );
}
