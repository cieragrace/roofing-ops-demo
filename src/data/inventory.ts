import { addDays } from "@/lib/format";
import { materialOrders } from "./materialOrders";
import { priceList } from "./priceList";
import { DEMO_TODAY, type InventoryMove, type InventoryMoveType, type InventoryRow } from "./types";

// Warehouse stock for Summit Supply Co. items, plus about three weeks of stock moves.
// The stock numbers below are today's counts. The opening count is worked out by
// replaying the moves backwards, so opening + moves = on hand always holds.

/** Items bought per job and never shelved, so they have no inventory row. */
export const SPECIAL_ORDER_ITEM_IDS = ["aurelia-designer", "high-pitch-underlay", "turbine-vent", "chimney-kit", "skylight-kit"];

/** Not priced yet: shown with a flag and left out of stock value. */
const UNPRICED = new Set(["counter-flashing", "touch-up-paint", "soffit-vent", "cap-nails"]);

/** Being cleared out, so never suggested for reorder. */
const DO_NOT_REORDER = new Set(["pipe-boot-lead"]);

// [onHand, reorderPoint, location] per price-list item, same order as `priceList`.
const STOCK: [number, number, string][] = [
  [412, 150, "Bay A1"], [96, 120, "Bay A2"], [58, 40, "Bay A3"], [44, 30, "Bay A4"], [27, 30, "Bay A4"],
  [38, 20, "Bay B1"], [22, 24, "Bay B1"], [14, 8, "Bay B2"], [31, 12, "Bay B2"], [16, 6, "Bay B3"],
  [120, 60, "Bay C1"], [46, 24, "Bay C1"], [6, 4, "Bay C2"], [88, 40, "Bay C2"],
  [240, 100, "Rack D1"], [18, 10, "Rack D1"], [35, 16, "Rack D2"], [12, 16, "Rack D2"],
  [140, 60, "Bin E1"], [9, 12, "Bin E1"], [5, 4, "Bin E2"],
  [52, 20, "Bin F1"], [17, 8, "Bin F1"],
  [96, 48, "Shelf G1"], [21, 12, "Shelf G1"], [64, 30, "Yard"], [3, 2, "Shelf G2"],
];

const COUNT_DATES = ["2026-11-16", "2026-11-09", "2026-11-13", "2026-11-02"];

type Line = [itemId: string, qty: number];

interface MovePlan {
  daysAgo: number;
  type: InventoryMoveType;
  jobId?: string;
  orderId?: string;
  note?: string;
  /** Pull, return, receive: [item, qty]. Adjustment: [item, signed difference]. */
  lines: Line[];
}

// Jobs are real demo jobs: built or scheduled in the weeks before DEMO_TODAY.
const PLANS: MovePlan[] = [
  { daysAgo: 25, type: "pull", jobId: "1037", lines: [["coil-nails", 2], ["cap-nails", 1], ["pipe-boot", 3], ["sealant", 4]] },
  { daysAgo: 20, type: "receive", orderId: "7001", note: "Order MO-7001 delivered", lines: [] },
  { daysAgo: 18, type: "receive", note: "Weekly supplier delivery", lines: [["sealant", 24], ["coil-nails", 12], ["cap-nails", 8], ["drip-edge", 40]] },
  { daysAgo: 17, type: "pull", jobId: "1043", lines: [["drip-edge", 24], ["step-flashing", 3], ["pipe-boot", 4], ["sealant", 6], ["touch-up-paint", 2]] },
  { daysAgo: 15, type: "pull", jobId: "1046", lines: [["step-flashing", 2], ["box-vent", 3], ["cap-nails", 2], ["coil-nails", 2]] },
  { daysAgo: 14, type: "return", jobId: "1043", note: "Leftover from the build", lines: [["sealant", 2], ["drip-edge", 3]] },
  { daysAgo: 11, type: "adjustment", note: "Shelf count", lines: [["sealant", -3], ["touch-up-paint", 2]] },
  { daysAgo: 10, type: "pull", jobId: "1048", lines: [["ridge-vent", 4], ["coil-nails", 2], ["starter-strip", 3]] },
  { daysAgo: 9, type: "pull", jobId: "1044", lines: [["pipe-boot", 2], ["sealant", 3], ["osb-decking", 2]] },
  { daysAgo: 8, type: "pull", jobId: "1051", lines: [["coil-nails", 3], ["drip-edge", 12], ["step-flashing", 2]] },
  { daysAgo: 7, type: "adjustment", note: "Bin recount", lines: [["cap-nails", -1], ["ice-water", 1]] },
  { daysAgo: 4, type: "pull", jobId: "1045", lines: [["pipe-boot", 3], ["box-vent", 2], ["coil-nails", 2], ["starter-strip", 2]] },
  { daysAgo: 3, type: "return", jobId: "1046", note: "Unused vent and nails", lines: [["box-vent", 1], ["coil-nails", 1]] },
  { daysAgo: 2, type: "pull", jobId: "1052", lines: [["coil-nails", 3], ["cap-nails", 2], ["sealant", 5], ["drip-edge", 10]] },
  { daysAgo: 1, type: "adjustment", note: "Rack recount", lines: [["pipe-boot-lead", -1], ["counter-flashing", -2]] },
];

const sign = (type: InventoryMoveType, qty: number): number => (type === "pull" ? -qty : qty);

function build(): { moves: InventoryMove[]; inventory: InventoryRow[] } {
  const tracked = priceList.flatMap((item, i) => (SPECIAL_ORDER_ITEM_IDS.includes(item.id) ? [] : [{ item, stock: STOCK[i] }]));
  const trackedIds = new Set(tracked.map((t) => t.item.id));

  // Moves with their lines resolved (a receive from an order takes the order's stocked lines).
  const resolved = PLANS.map((p, i) => {
    let lines: Line[] = p.lines;
    if (p.orderId) {
      const order = materialOrders.find((o) => o.id === p.orderId);
      if (!order) throw new Error(`Move plan ${i + 1}: no material order ${p.orderId}`);
      const merged = new Map<string, number>();
      for (const l of order.lines) if (trackedIds.has(l.itemId)) merged.set(l.itemId, (merged.get(l.itemId) ?? 0) + l.qty);
      lines = [...merged];
    }
    for (const [itemId] of lines) if (!trackedIds.has(itemId)) throw new Error(`Move plan ${i + 1}: ${itemId} is not stocked`);
    const movedOn = p.orderId ? (materialOrders.find((o) => o.id === p.orderId)?.deliveryDate ?? addDays(DEMO_TODAY, -p.daysAgo)) : addDays(DEMO_TODAY, -p.daysAgo);
    return { ...p, lines, movedOn };
  }).sort((a, b) => a.movedOn.localeCompare(b.movedOn));

  const net = new Map<string, number>();
  for (const m of resolved) for (const [itemId, qty] of m.lines) net.set(itemId, (net.get(itemId) ?? 0) + sign(m.type, qty));
  const opening = new Map(tracked.map(({ item, stock }) => [item.id, stock[0] - (net.get(item.id) ?? 0)]));

  // Replay forward: stock never goes negative, and each adjustment records the count it implies.
  const running = new Map(opening);
  const moves: InventoryMove[] = resolved.map((m, i) => ({
    id: String(8001 + i),
    type: m.type,
    movedOn: m.movedOn,
    jobId: m.jobId ?? null,
    orderId: m.orderId ?? null,
    note: m.note ?? "",
    lines: m.lines.map(([itemId, qty]) => {
      const next = (running.get(itemId) ?? 0) + sign(m.type, qty);
      if (next < 0) throw new Error(`Move ${8001 + i}: ${itemId} would go below zero`);
      running.set(itemId, next);
      return { itemId, qty, countedQty: m.type === "adjustment" ? next : null };
    }),
  }));

  const inventory: InventoryRow[] = tracked.map(({ item, stock }, i) => {
    const adjusted = moves.filter((m) => m.type === "adjustment" && m.lines.some((l) => l.itemId === item.id)).map((m) => m.movedOn);
    const counted = [COUNT_DATES[i % COUNT_DATES.length], ...adjusted].sort().at(-1) as string;
    return {
      id: `inv-${item.id}`,
      itemId: item.id,
      onHand: stock[0],
      openingOnHand: opening.get(item.id) as number,
      reorderPoint: stock[1],
      location: stock[2],
      lastCounted: counted,
      unitCostCents: UNPRICED.has(item.id) ? null : Math.round(item.priceCents * 0.88),
      doNotReorder: DO_NOT_REORDER.has(item.id),
    };
  });
  return { moves, inventory };
}

const built = build();
export const inventory: InventoryRow[] = built.inventory;
export const inventoryMoves: InventoryMove[] = built.moves;
