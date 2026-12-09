import type { ReactNode } from "react";
import type { InventoryMoveType } from "@/data/types";
import { INVENTORY_MOVE_LABELS } from "@/data/types";
import type { InventoryMoveRow } from "@/lib/db/queries";
import { cn } from "@/lib/cn";

/** A subtle status: a small dot and a word, no pill. */
export function Dot({ tone, children }: { tone: "gold" | "wine" | "sage"; children: ReactNode }) {
  const color = { gold: "text-gold-deep", wine: "text-wine", sage: "text-sage" }[tone];
  const dot = { gold: "bg-gold", wine: "bg-wine", sage: "bg-sage" }[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium", color)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", dot)} aria-hidden="true" />
      {children}
    </span>
  );
}

const MOVE_TONE: Record<InventoryMoveType, "gold" | "wine" | "sage"> = { pull: "wine", return: "sage", adjustment: "gold", receive: "sage" };

export function MoveType({ type }: { type: InventoryMoveType }) {
  return <Dot tone={MOVE_TONE[type]}>{INVENTORY_MOVE_LABELS[type]}</Dot>;
}

/** "Sealant x 4, Pipe Boot x 2 and 3 more". Adjustments read "Sealant: counted 40 (-3)". */
export function describeMoveItems(move: InventoryMoveRow, max = 3): string {
  const part = (l: InventoryMoveRow["lines"][number]) =>
    move.type === "adjustment"
      ? `${l.name}: counted ${l.countedQty} (${l.qty > 0 ? "+" : "−"}${Math.abs(l.qty)})`
      : `${l.name} × ${l.qty}`;
  const shown = move.lines.slice(0, max).map(part);
  const more = move.lines.length - shown.length;
  return more > 0 ? `${shown.join(", ")} and ${more} more` : shown.join(", ");
}

export const LABEL = "mb-1 block text-sm font-medium text-ink";
