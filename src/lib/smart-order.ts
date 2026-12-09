// Smart Order: turns roof measurements into a supplier material order.
// Pure functions only (no React, no database), so the same rules run in the
// form, in the seed data and in scripts/check-db.ts. Money is integer cents.

import type { MaterialOrderLine, PriceCategory, PriceItem } from "@/data/types";

/** Every constant the quantity rules use. Illustrative numbers. */
export const SMART_ORDER_RULES = {
  /** Shingle waste by pitch band: the first band whose `maxPitch` covers the pitch wins. */
  wasteBands: [
    { maxPitch: 6, pct: 10 },
    { maxPitch: 9, pct: 12 },
    { maxPitch: Infinity, pct: 15 },
  ],
  /** Squares this close to a whole square order as that whole square. */
  wholeSquareTolerance: 0.01,
  defaultBundlesPerSquare: 3,
  starterLfPerBundle: 105,
  ridgeCapLfPerBundle: 25,
  /** Courses of ice and water shield along the eaves. */
  iceWaterEaveCourses: 2,
  iceWaterLfPerRoll: 66,
  underlaymentSquaresPerRoll: 10,
  /** Rise (per 12) from which the heavier high-pitch underlayment is used. */
  steepPitch: 7,
  dripEdgeLfPerPiece: 10,
  squaresPerNailBox: 16,
  squaresPerCapNailPail: 20,
  stepFlashingLfPerBundle: 70,
  deliveryFeeCents: 8500,
  defaultTaxPct: 7.5,
  maxTaxPct: 15,
  maxQty: 9999,
} as const;

export const MIN_PITCH = 2;
export const MAX_PITCH = 14;
export const DRIP_EDGE_COLORS = ["White", "Almond", "Brown", "Charcoal", "Black"] as const;
export const SHINGLE_COLORS = ["Weathered Slate", "Driftwood", "Charcoal", "Autumn Brown", "Onyx"] as const;
/** Price-list ids of the vent types the form offers. */
export const VENT_ITEM_IDS = ["box-vent", "turbine-vent", "ridge-vent"] as const;

const ITEM = {
  starter: "starter-strip",
  ridgeCap: "hip-ridge-cap",
  iceWater: "ice-water",
  synthetic: "synthetic-underlay",
  highPitch: "high-pitch-underlay",
  dripEdge: "drip-edge",
  coilNails: "coil-nails",
  capNails: "cap-nails",
  pipeBoot: "pipe-boot",
  stepFlashing: "step-flashing",
  decking: "osb-decking",
} as const;

export interface SmartOrderInput {
  squares: number;
  /** Rise per 12, e.g. 6 for 6/12. */
  pitch: number;
  ridgeLf: number;
  hipLf: number;
  rakesLf: number;
  eavesLf: number;
  valleysLf: number;
  stepFlashingLf: number;
  pipeBoots: number;
  ventCount: number;
  ventItemId: string;
  dripEdgeColor: string;
  shingleId: string;
  shingleColor: string;
  redeckSheets: number;
  delivery: boolean;
  /** Sales tax percent, 0 to 15. */
  taxPct: number;
}

export type SmartOrderLineKey =
  | "shingles"
  | "starter"
  | "ridge-cap"
  | "ice-water"
  | "underlayment"
  | "drip-edge"
  | "step-flashing"
  | "pipe-boots"
  | "vents"
  | "coil-nails"
  | "cap-nails"
  | "redeck";

export interface SmartOrderLine extends MaterialOrderLine {
  key: SmartOrderLineKey;
  sku: string;
  /** Quantity the rule produced, before any override. */
  autoQty: number;
  /** Short flag shown beside the line, e.g. the steep-pitch switch. */
  flag?: string;
  amountCents: number;
}

export interface OrderTotals {
  materialsCents: number;
  taxCents: number;
  deliveryCents: number;
  totalCents: number;
}

export interface SmartOrder {
  lines: SmartOrderLine[];
  totals: OrderTotals;
  /** Waste percent chosen by the pitch band. */
  wastePct: number;
  /** Squares ordered after waste (and the whole-square rule). */
  orderSquares: number;
  /** True when the pitch switched the underlayment. */
  steep: boolean;
  taxBp: number;
  deliveryFeeCents: number;
}

export type QtyOverrides = Partial<Record<SmartOrderLineKey, number>>;

/** A finite, non-negative number; anything else becomes 0. */
export function clean(n: unknown, max: number = Number.MAX_SAFE_INTEGER): number {
  return typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
}

/** A whole, non-negative order quantity. */
export function cleanQty(n: unknown): number {
  return Math.round(clean(n, SMART_ORDER_RULES.maxQty));
}

export function cleanPitch(n: unknown): number {
  const p = Math.round(clean(n));
  return Math.min(MAX_PITCH, Math.max(MIN_PITCH, p || MIN_PITCH));
}

/** Shingle waste percent for a pitch. */
export function wastePctForPitch(pitch: number): number {
  const p = cleanPitch(pitch);
  return (SMART_ORDER_RULES.wasteBands.find((b) => p <= b.maxPitch) ?? SMART_ORDER_RULES.wasteBands[0]).pct;
}

export function isSteep(pitch: number): boolean {
  return cleanPitch(pitch) >= SMART_ORDER_RULES.steepPitch;
}

/**
 * Squares to order after waste. A result within 0.01 of a whole square is
 * that whole square, so 30 sq + 10% orders 33 squares, not 33.000000000000004.
 */
export function orderSquaresFor(squares: number, wastePct: number): number {
  const raw = clean(squares) * (1 + clean(wastePct) / 100);
  const whole = Math.round(raw);
  return Math.abs(raw - whole) <= SMART_ORDER_RULES.wholeSquareTolerance + 1e-9 ? whole : raw;
}

/**
 * Whole bundles for a number of squares, always rounded up:
 * 32.1 sq at 3 bundles per square is 96.3, so 97 bundles. Squares within
 * 0.01 of a whole square stay clean: 32.01 sq orders 96 bundles, not 97.
 */
export function bundlesForSquares(squares: number, bundlesPerSquare: number): number {
  const sq = orderSquaresFor(squares, 0);
  return Math.max(0, Math.ceil(sq * clean(bundlesPerSquare) - 1e-9));
}

/** Feet (or squares) divided into packs, rounded up to a whole pack. */
export function packsFor(amount: number, perPack: number): number {
  return perPack > 0 ? Math.max(0, Math.ceil(clean(amount) / perPack - 1e-9)) : 0;
}

/** A percent for a label: up to two decimals, trailing zeros trimmed (7.25 -> "7.25%", 7.5 -> "7.5%", 7 -> "7%"). */
export function percentLabel(pct: number): string {
  return `${clean(pct).toFixed(2).replace(/\.?0+$/, "")}%`;
}

/** Tax in basis points from a percent (7.5 -> 750). */
export function taxBpFor(taxPct: number): number {
  return Math.round(clean(taxPct, SMART_ORDER_RULES.maxTaxPct) * 100);
}

/** Materials, sales tax on materials, delivery and the grand total. Integer cents. */
export function orderTotals(lines: { qty: number; unitCents: number }[], taxBp: number, deliveryFeeCents: number): OrderTotals {
  const materialsCents = lines.reduce((n, l) => n + Math.round(l.qty * l.unitCents), 0);
  const taxCents = Math.round((materialsCents * taxBp) / 10000);
  const deliveryCents = Math.round(clean(deliveryFeeCents));
  return { materialsCents, taxCents, deliveryCents, totalCents: materialsCents + taxCents + deliveryCents };
}

const fmt = (n: number) => String(Math.round(n * 100) / 100);

/**
 * Build the order. `overrides` replaces the calculated quantity of a line by
 * key; the line keeps its `autoQty` so the form can offer a reset.
 */
export function buildSmartOrder(input: SmartOrderInput, prices: PriceItem[], overrides: QtyOverrides = {}): SmartOrder {
  const R = SMART_ORDER_RULES;
  const byId = new Map(prices.map((p) => [p.id, p]));
  const sq = clean(input.squares);
  const pitch = cleanPitch(input.pitch);
  const wastePct = wastePctForPitch(pitch);
  const orderSquares = orderSquaresFor(sq, wastePct);
  const steep = isSteep(pitch);
  const eaves = clean(input.eavesLf);
  const rakes = clean(input.rakesLf);
  const ridgeHip = clean(input.ridgeLf) + clean(input.hipLf);
  const valleys = clean(input.valleysLf);
  const perimeter = eaves + rakes;

  const lines: SmartOrderLine[] = [];
  const add = (key: SmartOrderLineKey, itemId: string, autoQty: number, basis: string, opts: { description?: string; flag?: string } = {}) => {
    const item = byId.get(itemId);
    if (!item || autoQty <= 0) return;
    const override = overrides[key];
    const edited = override !== undefined && cleanQty(override) !== autoQty;
    const qty = edited ? cleanQty(override) : autoQty;
    lines.push({
      key,
      itemId,
      sku: item.sku,
      description: opts.description ?? item.name,
      category: item.category,
      basis,
      autoQty,
      qty,
      unit: item.unit,
      unitCents: item.priceCents,
      edited,
      flag: opts.flag,
      amountCents: qty * item.priceCents,
    });
  };

  const shingle = byId.get(input.shingleId);
  if (shingle) {
    const perSquare = shingle.unitsPerSquare ?? R.defaultBundlesPerSquare;
    add(
      "shingles",
      shingle.id,
      bundlesForSquares(orderSquares, perSquare),
      `${fmt(sq)} sq + ${wastePct}% waste at ${pitch}/12 = ${fmt(orderSquares)} sq, ${perSquare} bundles per sq, rounded up`,
      { description: input.shingleColor ? `${shingle.name}, ${input.shingleColor}` : shingle.name },
    );
  }
  add("starter", ITEM.starter, packsFor(perimeter, R.starterLfPerBundle), `${fmt(perimeter)} LF eaves + rakes ÷ ${R.starterLfPerBundle} LF per bundle`);
  add("ridge-cap", ITEM.ridgeCap, packsFor(ridgeHip, R.ridgeCapLfPerBundle), `${fmt(ridgeHip)} LF ridge + hip ÷ ${R.ridgeCapLfPerBundle} LF per bundle`);
  add(
    "ice-water",
    ITEM.iceWater,
    packsFor(eaves * R.iceWaterEaveCourses + valleys, R.iceWaterLfPerRoll),
    `${fmt(eaves)} LF eaves × ${R.iceWaterEaveCourses} courses + ${fmt(valleys)} LF valleys ÷ ${R.iceWaterLfPerRoll} LF per roll`,
  );
  add(
    "underlayment",
    steep ? ITEM.highPitch : ITEM.synthetic,
    packsFor(sq, R.underlaymentSquaresPerRoll),
    `${fmt(sq)} sq ÷ ${R.underlaymentSquaresPerRoll} sq per roll`,
    steep ? { flag: "Auto-switched: steep pitch" } : {},
  );
  const drip = byId.get(ITEM.dripEdge);
  add("drip-edge", ITEM.dripEdge, packsFor(perimeter, R.dripEdgeLfPerPiece), `${fmt(perimeter)} LF eaves + rakes ÷ ${R.dripEdgeLfPerPiece} ft pieces`, {
    description: drip && input.dripEdgeColor ? `${drip.name}, ${input.dripEdgeColor}` : undefined,
  });
  add(
    "step-flashing",
    ITEM.stepFlashing,
    packsFor(input.stepFlashingLf, R.stepFlashingLfPerBundle),
    `${fmt(clean(input.stepFlashingLf))} LF ÷ ${R.stepFlashingLfPerBundle} LF per bundle`,
  );
  add("pipe-boots", ITEM.pipeBoot, cleanQty(input.pipeBoots), "As entered");
  add("vents", input.ventItemId, cleanQty(input.ventCount), "As entered");
  add("coil-nails", ITEM.coilNails, packsFor(sq, R.squaresPerNailBox), `${fmt(sq)} sq ÷ ${R.squaresPerNailBox} sq per box`);
  add("cap-nails", ITEM.capNails, packsFor(sq, R.squaresPerCapNailPail), `${fmt(sq)} sq ÷ ${R.squaresPerCapNailPail} sq per pail, for the underlayment`);
  add("redeck", ITEM.decking, cleanQty(input.redeckSheets), "Re-deck sheets as entered");

  const taxBp = taxBpFor(input.taxPct);
  const deliveryFeeCents = input.delivery && lines.some((l) => l.qty > 0) ? R.deliveryFeeCents : 0;
  return { lines, totals: orderTotals(lines, taxBp, deliveryFeeCents), wastePct, orderSquares, steep, taxBp, deliveryFeeCents };
}

/** The lines worth saving or printing: everything with a quantity. */
export function toOrderLines(lines: SmartOrderLine[]): MaterialOrderLine[] {
  return lines
    .filter((l) => l.qty > 0)
    .map(({ itemId, description, category, basis, qty, unit, unitCents, edited }) => ({ itemId, description, category, basis, qty, unit, unitCents, edited }));
}

/** Printed order form sections, in print order, and the price categories each one holds. */
export const ORDER_SECTIONS: { title: string; categories: PriceCategory[] }[] = [
  { title: "Shingles to order", categories: ["Shingles"] },
  { title: "Underlayment", categories: ["Underlayment"] },
  { title: "Metals", categories: ["Flashing"] },
  { title: "Vents", categories: ["Ventilation"] },
  { title: "Nails and misc", categories: ["Fasteners", "Accessories"] },
];
