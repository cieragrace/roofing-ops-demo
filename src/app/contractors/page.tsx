import type { Metadata } from "next";
import { Suspense } from "react";
import { ContractorsList } from "@/components/contractors/ContractorsList";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Contractors" };

export default function ContractorsPage() {
  return (
    <>
      <PageHeader title="Contractors" subtitle="Crews, trades and invoice history." />
      <Suspense fallback={<p className="px-1 text-sm text-ink-soft">Loading contractors…</p>}>
        <ContractorsList />
      </Suspense>
    </>
  );
}
