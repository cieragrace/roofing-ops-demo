import type { Metadata } from "next";
import { ReorderSheet } from "@/components/inventory/ReorderSheet";

export const metadata: Metadata = { title: "Reorder Sheet" };

export default function ReorderPage() {
  return <ReorderSheet />;
}
