import type { Metadata } from "next";
import { EstimatingWorkbench } from "@/components/estimating/EstimatingWorkbench";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Estimating" };

export default function EstimatingPage() {
  return (
    <>
      <div className="no-print">
        <PageHeader title="Estimating" subtitle="Repair and replacement bid builders, priced from the Summit Supply Co. list." />
      </div>
      <EstimatingWorkbench />
    </>
  );
}
