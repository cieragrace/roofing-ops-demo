// Inventory rules that more than one place needs. Pure functions.

/** A reorder brings stock back up to this many times the reorder point. */
export const RESTOCK_MULTIPLE = 2;

/** Suggested order quantity for an item at or below its reorder point: restock to twice the point, at least one. */
export function suggestedOrderQty(onHand: number, reorderPoint: number): number {
  return Math.max(1, reorderPoint * RESTOCK_MULTIPLE - onHand);
}

/** Cost of a quantity at a unit cost, or null when the item is not priced. */
export function lineCostCents(qty: number, unitCostCents: number | null): number | null {
  return unitCostCents === null ? null : qty * unitCostCents;
}

/** The change a move makes to on hand: a pull takes stock out, the other types add (an adjustment is already signed). */
export function signedQty(type: "pull" | "return" | "adjustment" | "receive", qty: number): number {
  return type === "pull" ? -qty : qty;
}
