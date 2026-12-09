import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ComingSoon } from "@/components/ui/ComingSoon";

// Placeholder: the section agent replaces this file.
export const metadata: Metadata = { title: "Contractors" };

export default function ContractorsPage() {
  return (
    <>
      <PageHeader title="Contractors" subtitle="Crews, trades and invoice history." />
      <ComingSoon />
    </>
  );
}
