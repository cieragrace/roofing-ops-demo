"use client";

import { Card } from "@/components/ui/Card";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getMaterialOrders } from "@/lib/db/queries";
import { OrdersTable } from "./OrdersList";

/** The job's material orders. Renders nothing until the job has one. */
export function JobOrders({ jobId }: { jobId: string }) {
  const count = useQuery((db) => getMaterialOrders(db, { jobId }).length, [jobId]);
  if (!count) return null;
  return (
    <Card title="Material orders" padding="none" className="mt-4 lg:mt-6" id="material-orders">
      <OrdersTable jobId={jobId} />
    </Card>
  );
}
