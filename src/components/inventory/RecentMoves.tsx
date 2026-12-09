"use client";

import Link from "next/link";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInventoryMoves, type InventoryMoveRow } from "@/lib/db/queries";
import { formatDateShort } from "@/lib/format";
import { orderHref } from "@/lib/selectors";
import { describeMoveItems, MoveType } from "./ui";

const LINK = "font-medium text-wine hover:underline";

function whereCell(m: InventoryMoveRow) {
  if (m.jobId) return <Link href={`/jobs/${m.jobId}/`} className={LINK}>{m.jobNumber}</Link>;
  if (m.orderId) return <Link href={orderHref({ id: m.orderId, seeded: m.orderSeeded })} className={LINK}>{m.orderNumber}</Link>;
  return <span className="text-ink-soft">Warehouse</span>;
}

const columns: Column<InventoryMoveRow>[] = [
  { key: "date", header: "Date", primary: true, cell: (m) => formatDateShort(m.movedOn) },
  { key: "type", header: "Type", mobile: "aside", cell: (m) => <MoveType type={m.type} /> },
  { key: "where", header: "Job or order", mobile: "trailing", cell: whereCell },
  { key: "items", header: "Items", mobile: "meta", className: "min-w-64", cell: (m) => <span className="text-ink-soft">{describeMoveItems(m)}{m.note && m.type !== "pull" && m.type !== "return" ? ` · ${m.note}` : ""}</span> },
];

const PAGE = 8;

/** Stock moves, newest first. Pass `jobId` to see one job's moves. */
export function RecentMoves({ jobId }: { jobId?: string }) {
  const [all, setAll] = useState(false);
  const rows = useQuery((db) => getInventoryMoves(db, { jobId }), [jobId]);
  const shown = all ? rows : rows.slice(0, PAGE);
  return (
    <Card
      id="recent-moves"
      title="Recent moves"
      padding="none"
      className="scroll-mt-20 overflow-hidden"
      action={
        rows.length > PAGE && (
          <button type="button" className="pr-4 text-sm font-medium text-wine hover:underline sm:pr-6" onClick={() => setAll(!all)}>
            {all ? "Show fewer" : `Show all ${rows.length}`}
          </button>
        )
      }
    >
      <DataTable caption="Recent stock moves" columns={columns} rows={shown} rowKey={(m) => m.id} empty="No stock moves yet." />
    </Card>
  );
}
