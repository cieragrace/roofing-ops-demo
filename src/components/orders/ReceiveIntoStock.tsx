"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInventoryMoves, type MaterialOrderRow, type ReceiveResult } from "@/lib/db/queries";
import { formatDateShort } from "@/lib/format";
import { useDemoStore } from "@/store/demo-store";

/**
 * Mark an order delivered and receive its stocked items into the warehouse, after a confirm step
 * (the same dialog Mark Paid uses). The button is shown until the order is delivered, then it stays
 * as a disabled "Received into stock", so a second click is not possible. Items that are not
 * stock-tracked (special order) are skipped and listed. A draft or an ordered order can be received.
 */
export function ReceiveIntoStock({ order }: { order: MaterialOrderRow }) {
  const { receiveMaterialOrder } = useDemoStore();
  const receipt = useQuery((db) => getInventoryMoves(db, { orderId: order.id })[0], [order.id, order.status]);
  const [result, setResult] = useState<ReceiveResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const delivered = order.status === "delivered";
  const stocked = new Set(receipt?.lines.map((l) => l.itemId));
  const skipped = result ? result.skipped.map((s) => s.description) : delivered ? order.lines.filter((l) => !stocked.has(l.itemId)).map((l) => l.description) : [];
  const received = result ? result.received.length : (receipt?.lines.length ?? 0);

  const receive = () => {
    try {
      setResult(receiveMaterialOrder(order.id));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The order could not be received.");
    }
  };

  return (
    <div className="no-print mx-auto mb-4 flex w-full max-w-[8.5in] flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-blush-deep bg-cream px-4 py-3">
      {delivered ? (
        <Button variant="secondary" disabled>Received into stock</Button>
      ) : (
        <Button variant="gold" onClick={() => setConfirming(true)}>Mark delivered</Button>
      )}
      <p role="status" className={error ? "min-w-0 flex-1 basis-60 text-sm text-wine" : "min-w-0 flex-1 basis-60 text-sm text-ink-soft"}>
        {error ??
          (delivered ? (
            <>
              {receipt ? (
                <>
                  Received {received} {received === 1 ? "item" : "items"} into stock on {formatDateShort(receipt.movedOn)}.{" "}
                  <Link href="/inventory/#recent-moves" className="font-medium text-wine hover:underline">See the stock move</Link>.
                </>
              ) : (
                "Delivered. None of this order's items are tracked in stock."
              )}
              {skipped.length > 0 && <> Not stock-tracked, so not added: {skipped.join(", ")}.</>}
            </>
          ) : (
            "Adds this order's stocked items to the warehouse and sets the order to Delivered. It can only be received once."
          ))}
      </p>
      <ConfirmDialog
        open={confirming}
        title={`Mark ${order.number} delivered?`}
        confirmLabel="Mark delivered"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          receive();
          setConfirming(false);
        }}
      >
        This order&apos;s lines are received into warehouse stock and the order is set to Delivered. Items that are not stock-tracked are skipped. It can only be received once.
      </ConfirmDialog>
    </div>
  );
}
