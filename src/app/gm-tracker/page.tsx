import type { Metadata } from "next";
import { GmTracker } from "@/components/gm-tracker/GmTracker";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "GM Tracker" };

export default function GmTrackerPage() {
  return (
    <>
      <PageHeader title="GM Tracker" subtitle="Every job by stage, per project manager." />
      <GmTracker />
    </>
  );
}
