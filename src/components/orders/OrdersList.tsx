"use client";

import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getMaterialOrders, type MaterialOrderRow } from "@/lib/db/queries";
import { formatDateShort, formatMoney, formatNumber } from "@/lib/format";
import { orderHref } from "@/lib/selectors";
import { OrderStatus } from "./OrderStatus";

const columns: Column<MaterialOrderRow>[] = [
  { key: "number", header: "Order", primary: true, cell: (o) => o.number },
  { key: "customer", header: "Customer", mobile: "title", cell: (o) => o.customer || "Stock order" },
  { key: "address", header: "Ship to", className: "hidden lg:table-cell", mobile: "hidden", cell: (o) => o.address || "Will call" },
  { key: "job", header: "Job", mobile: "hidden", className: "whitespace-nowrap", cell: (o) => o.jobNumber ?? "No job" },
  { key: "delivery", header: "Delivery", className: "whitespace-nowrap", cell: (o) => `${o.delivery ? "Deliver" : "Pickup"} ${formatDateShort(o.deliveryDate)}` },
  { key: "lines", header: "Lines", align: "right", mobile: "hidden", className: "hidden md:table-cell", cell: (o) => formatNumber(o.lineCount) },
  { key: "status", header: "Status", mobile: "aside", cell: (o) => <OrderStatus status={o.status} /> },
  { key: "total", header: "Total", align: "right", mobile: "trailing", cell: (o) => formatMoney(o.totalCents) },
];

/** Material orders, newest first. Pass `jobId` for one job's orders. */
export function OrdersTable({ jobId, empty }: { jobId?: string; empty?: string }) {
  const rows = useQuery((db) => getMaterialOrders(db, { jobId }), [jobId]);
  return (
    <DataTable
      caption={jobId ? "Material orders for this job" : "Material orders"}
      columns={jobId ? columns.filter((c) => c.key !== "job" && c.key !== "customer" && c.key !== "address") : columns}
      rows={rows}
      rowKey={(o) => o.id}
      rowHref={orderHref}
      empty={empty ?? "No material orders yet."}
      className="py-1"
    />
  );
}

export function OrdersList() {
  const rows = useQuery((db) => getMaterialOrders(db), []);
  const session = rows.filter((o) => !o.seeded).length;
  const total = rows.reduce((n, o) => n + o.totalCents, 0);
  return (
    <>
      <p className="mb-3 px-1 text-sm text-ink-soft" aria-live="polite">
        <strong className="font-semibold text-ink">{formatNumber(rows.length)}</strong> {rows.length === 1 ? "order" : "orders"}
        {" · "}
        <strong className="font-semibold text-ink">{formatMoney(total, { cents: false })}</strong> in materials, tax and delivery
        {session > 0 && ` · ${session} saved this session`}
      </p>
      <Card padding="none">
        <OrdersTable />
      </Card>
    </>
  );
}
