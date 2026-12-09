"use client";

import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getMaterialOrder } from "@/lib/db/queries";
import { MaterialOrderPaper } from "./MaterialOrderPaper";
import { ReceiveIntoStock } from "./ReceiveIntoStock";

const LINK = "inline-flex min-h-8 items-center text-wine hover:underline";

/** A saved material order as the printed form, with a small screen-only toolbar. */
export function MaterialOrderDocument({ id }: { id: string }) {
  const order = useQuery((db) => getMaterialOrder(db, id), [id]);

  if (!order) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-dashed border-blush-deep px-4 py-10 text-center">
        <h1 className="text-2xl font-semibold text-wine">Order not found</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Orders saved in the demo live in this browser tab only, so a refresh or a new tab starts over with the sample orders.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <ButtonLink href="/orders/" variant="secondary">All orders</ButtonLink>
          <ButtonLink href="/orders/new/">New Smart Order</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-medium">
          <Link href="/orders/" className={`${LINK} gap-1.5`}>
            <span aria-hidden="true">←</span> Orders
          </Link>
          {order.jobId && order.jobNumber && (
            <Link href={`/jobs/${order.jobId}/`} className={LINK}>
              Job {order.jobNumber}
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink href={order.jobId ? `/orders/new/?job=${order.jobId}` : "/orders/new/"} variant="secondary">
            New Smart Order
          </ButtonLink>
          <Button onClick={() => window.print()}>Print / Save PDF</Button>
        </div>
      </div>
      {!order.seeded && (
        <p role="status" className="no-print mx-auto mb-4 w-full max-w-[8.5in] rounded-lg border border-sage/40 bg-sage-soft px-4 py-2.5 text-sm text-sage">
          Saved as {order.number}. It stays in the orders list until this tab is refreshed.
        </p>
      )}
      <ReceiveIntoStock order={order} />
      <MaterialOrderPaper order={order} />
      <div className="no-print mt-4 text-center">
        <ButtonLink href="/orders/" variant="secondary" size="sm">Back to orders</ButtonLink>
      </div>
    </div>
  );
}
