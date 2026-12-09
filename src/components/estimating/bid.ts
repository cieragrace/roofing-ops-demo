// Pure bid math for the Estimating calculators. All money is integer cents.

import { LABOR_RATES, PITCH_OPTIONS, REPAIR_ADD_ONS } from "@/data/rates";
import type { PriceItem } from "@/data/types";
import { lineTotalCents } from "@/lib/selectors";
import { bundlesForSquares, orderSquaresFor } from "@/lib/smart-order";

export type BidGroup = "Materials" | "Labor" | "Other";

export interface BidLine {
  id: string;
  group: BidGroup;
  description: string;
  qty: number;
  unit: string;
  unitCents: number;
}


export interface BidTotals {
  materialsCents: number;
  laborCents: number;
  otherCents: number;
  subtotalCents: number;
  overheadCents: number;
  taxCents: number;
  totalCents: number;
}

/** Overhead and profit apply to the whole subtotal; sales tax applies to materials only. */
export function totalsFor(lines: BidLine[], overheadRate: number, taxRate: number): BidTotals {
  const sum = (g: BidGroup) => lines.filter((l) => l.group === g).reduce((n, l) => n + lineTotalCents(l), 0);
  const materialsCents = sum("Materials");
  const laborCents = sum("Labor");
  const otherCents = sum("Other");
  const subtotalCents = materialsCents + laborCents + otherCents;
  const overheadCents = Math.round(subtotalCents * overheadRate);
  const taxCents = Math.round(materialsCents * taxRate);
  return { materialsCents, laborCents, otherCents, subtotalCents, overheadCents, taxCents, totalCents: subtotalCents + overheadCents + taxCents };
}

export interface Bid {
  kind: "Replacement" | "Repair";
  scope: string[];
  lines: BidLine[];
  overheadRate: number;
  taxRate: number;
  totals: BidTotals;
}

export const DEFAULT_TAX_RATE = 0.075;

/** Units that read the same for one or many. */
const INVARIANT_UNITS = new Set(["each", "linear ft", "flat"]);

/** A unit after a quantity: "1 hour", "2 hours", "3 each", "10 linear ft". */
export function unitLabel(unit: string, qty: number): string {
  return qty === 1 || INVARIANT_UNITS.has(unit) ? unit : `${unit}s`;
}

/** A price beside its unit: "$85.00 each", "$95.00 per hour". */
export function perUnitLabel(price: string, unit: string): string {
  return unit === "each" ? `${price} each` : `${price} per ${unit}`;
}

const byId = (items: PriceItem[]) => new Map(items.map((p) => [p.id, p]));

export interface ReplacementInput {
  squares: number;
  pitchId: string;
  layers: number;
  shingleId: string;
  wastePct: number; // 0..30 (percent)
  iceWaterLf: number;
  dripEdgeLf: number;
  ridgeVentLf: number;
  redeckSheets: number;
  overheadPct: number;
  taxPct: number;
}

export function buildReplacement(input: ReplacementInput, prices: PriceItem[]): Bid {
  const p = byId(prices);
  const lines: BidLine[] = [];
  const material = (id: string, description: string, qty: number) => {
    const item = p.get(id);
    if (item && qty > 0) lines.push({ id, group: "Materials", description, qty, unit: item.unit, unitCents: item.priceCents });
  };
  const sq = Math.max(0, input.squares);
  // The same rounding as Smart Order: 50 sq + 10% is 55 squares and 165 bundles, never 166 from float error.
  const orderSquares = orderSquaresFor(sq, input.wastePct);
  const shingle = p.get(input.shingleId);
  const pitch = PITCH_OPTIONS.find((o) => o.id === input.pitchId) ?? PITCH_OPTIONS[0];

  if (shingle) material(shingle.id, shingle.name, bundlesForSquares(orderSquares, shingle.unitsPerSquare ?? 3));
  material("hip-ridge-cap", "Hip and Ridge Cap Shingles", Math.ceil(sq / 5));
  material("starter-strip", "Starter Strip Shingles", Math.ceil(sq / 5));
  material("synthetic-underlay", "Synthetic Underlayment", bundlesForSquares(orderSquares, p.get("synthetic-underlay")?.unitsPerSquare ?? 0.1));
  material("coil-nails", "Coil Roofing Nails, 1-1/4 in", Math.ceil(sq / 16));
  // A 2-square roll of 36 in ice and water shield covers about 66 linear feet.
  material("ice-water", "Ice and Water Shield", Math.ceil(input.iceWaterLf / 66));
  material("drip-edge", "Drip Edge, 10 ft", Math.ceil(input.dripEdgeLf / 10));
  material("ridge-vent", "Ridge Vent, 4 ft Section", Math.ceil(input.ridgeVentLf / 4));
  material("osb-decking", "OSB Decking, 7/16 in Sheet", input.redeckSheets);

  const labor = (id: string, description: string, qty: number, unit: string, unitCents: number) => {
    if (qty > 0) lines.push({ id, group: "Labor", description, qty, unit, unitCents });
  };
  const m = pitch.multiplier;
  labor("install", `Install labor, ${pitch.label}`, sq, "square", Math.round(LABOR_RATES.installPerSquareCents * m));
  labor("tearoff", `Tear-off, ${input.layers} ${input.layers === 1 ? "layer" : "layers"}`, sq * input.layers, "square-layer", Math.round(LABOR_RATES.tearOffPerSquarePerLayerCents * m));
  if (sq > 0) {
    lines.push({ id: "disposal", group: "Other", description: "Dumpster and disposal", qty: 1, unit: "flat", unitCents: LABOR_RATES.disposalFlatCents });
    lines.push({ id: "permit", group: "Other", description: "Permit allowance", qty: 1, unit: "flat", unitCents: LABOR_RATES.permitAllowanceCents });
  }

  const overheadRate = input.overheadPct / 100;
  const taxRate = input.taxPct / 100;
  return {
    kind: "Replacement",
    scope: [
      `${sq} squares, ${pitch.label}`,
      `${input.layers} ${input.layers === 1 ? "layer" : "layers"} torn off`,
      shingle ? `${shingle.name}, ${input.wastePct}% waste` : "",
    ].filter(Boolean),
    lines,
    overheadRate,
    taxRate,
    totals: totalsFor(lines, overheadRate, taxRate),
  };
}

/** Linear-foot add-ons buy materials in packs; this is how many feet one priced unit covers. */
const FEET_PER_PRICE_UNIT: Record<string, number> = { "step-flashing": 70, "counter-flashing": 10, "hip-ridge-cap": 25 };

/** Splits an add-on's installed unit price into a material part (from the price list) and labor. */
export function repairAddOnSplit(addOnId: string, prices: PriceItem[]): { materialCents: number; laborCents: number } {
  const addOn = REPAIR_ADD_ONS.find((a) => a.id === addOnId);
  if (!addOn) return { materialCents: 0, laborCents: 0 };
  const item = addOn.priceItemId ? byId(prices).get(addOn.priceItemId) : undefined;
  const per = item ? Math.round(item.priceCents / (FEET_PER_PRICE_UNIT[item.id] ?? 1)) : 0;
  const materialCents = Math.min(per, addOn.unitCents);
  return { materialCents, laborCents: addOn.unitCents - materialCents };
}

export interface RepairInput {
  qty: Record<string, number>;
  hours: number;
  trips: number;
  overheadPct: number;
  taxPct: number;
}

export function buildRepair(input: RepairInput, prices: PriceItem[]): Bid {
  const lines: BidLine[] = [];
  const scope: string[] = [];
  for (const a of REPAIR_ADD_ONS) {
    const qty = input.qty[a.id] ?? 0;
    if (qty <= 0) continue;
    const { materialCents, laborCents } = repairAddOnSplit(a.id, prices);
    lines.push({ id: `${a.id}-m`, group: "Materials", description: `${a.label}: materials`, qty, unit: a.unit, unitCents: materialCents });
    lines.push({ id: `${a.id}-l`, group: "Labor", description: `${a.label}: install`, qty, unit: a.unit, unitCents: laborCents });
    scope.push(`${a.label}, ${qty} ${unitLabel(a.unit, qty)}`);
  }
  if (input.hours > 0) {
    lines.push({ id: "hours", group: "Labor", description: "Technician time", qty: input.hours, unit: "hour", unitCents: LABOR_RATES.repairHourlyCents });
    scope.push(`${input.hours} technician ${input.hours === 1 ? "hour" : "hours"}`);
  }
  if (input.trips > 0) lines.push({ id: "trip", group: "Other", description: "Trip charge", qty: input.trips, unit: "visit", unitCents: LABOR_RATES.repairTripChargeCents });
  const overheadRate = input.overheadPct / 100;
  const taxRate = input.taxPct / 100;
  return { kind: "Repair", scope, lines: lines.filter((l) => l.unitCents > 0), overheadRate, taxRate, totals: totalsFor(lines, overheadRate, taxRate) };
}
