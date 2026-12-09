"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInventoryMoves, type InventoryMoveRow } from "@/lib/db/queries";
import { formatDateShort } from "@/lib/format";
import { describeMoveItems, MoveType } from "./ui";

const columns: Column<InventoryMoveRow>[] = [
  { key: "date", header: "Date", primary: true, cell: (m) => formatDateShort(m.movedOn) },
  { key: "type", header: "Type", mobile: "aside", cell: (m) => <MoveType type={m.type} /> },
  { key: "items", header: "Items", mobile: "meta", className: "min-w-64", cell: (m) => <span className="text-ink-soft">{describeMoveItems(m, 6)}{m.note ? ` · ${m.note}` : ""}</span> },
];

/** Material pulled from the warehouse for this job (and anything returned). Renders nothing until the job has a move. */
export function JobStockMoves({ jobId }: { jobId: string }) {
  const moves = useQuery((db) => getInventoryMoves(db, { jobId }), [jobId]);
  if (!moves.length) return null;
  return (
    <Card
      id="stock-moves"
      title="Materials pulled from stock"
      padding="none"
      className="mt-4 scroll-mt-20 overflow-hidden lg:mt-6"
      action={<Link href="/inventory/#recent-moves" className="pr-4 text-sm font-medium text-wine hover:underline sm:pr-6">All stock moves</Link>}
    >
      <DataTable caption="Stock moves for this job" columns={columns} rows={moves} rowKey={(m) => m.id} />
    </Card>
  );
}
