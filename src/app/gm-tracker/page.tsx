import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ComingSoon } from "@/components/ui/ComingSoon";

// Placeholder: the section agent replaces this file.
export const metadata: Metadata = { title: "GM Tracker" };

export default function GmTrackerPage() {
  return (
    <>
      <PageHeader title="GM Tracker" subtitle="Every job by stage, per project manager." />
      <ComingSoon />
    </>
  );
}
