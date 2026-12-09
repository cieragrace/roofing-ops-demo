import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ComingSoon } from "@/components/ui/ComingSoon";

// Placeholder: the section agent replaces this file.
export const metadata: Metadata = { title: "Materials & Pricing" };

export default function MaterialsPage() {
  return (
    <>
      <PageHeader title="Materials & Pricing" subtitle="Summit Supply Co. price list and inventory." />
      <ComingSoon />
    </>
  );
}
