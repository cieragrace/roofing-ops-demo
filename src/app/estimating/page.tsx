import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ComingSoon } from "@/components/ui/ComingSoon";

// Placeholder: the section agent replaces this file.
export const metadata: Metadata = { title: "Estimating" };

export default function EstimatingPage() {
  return (
    <>
      <PageHeader title="Estimating" subtitle="Repair and replacement bid builders." />
      <ComingSoon />
    </>
  );
}
