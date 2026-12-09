import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ComingSoon } from "@/components/ui/ComingSoon";

// Placeholder: the section agent replaces this file.
export const metadata: Metadata = { title: "Licensing, Permits & Codes" };

export default function LicensingPage() {
  return (
    <>
      <PageHeader title="Licensing, Permits & Codes" subtitle="Licenses, permit steps and inspections by municipality." />
      <ComingSoon />
    </>
  );
}
