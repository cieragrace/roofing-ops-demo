import type { Cents } from "./types";

// Labor and pricing rules for the Estimating calculators. Illustrative only.

export interface PitchOption {
  id: string;
  label: string;
  /** Multiplier applied to labor. */
  multiplier: number;
}

export const PITCH_OPTIONS: PitchOption[] = [
  { id: "walkable", label: "4/12 to 6/12 (walkable)", multiplier: 1 },
  { id: "moderate", label: "7/12 to 9/12 (moderate)", multiplier: 1.15 },
  { id: "steep", label: "10/12 and steeper", multiplier: 1.3 },
];

export const LABOR_RATES = {
  /** Install labor per square. */
  installPerSquareCents: 11500 as Cents,
  /** Tear-off labor per square, per layer removed. */
  tearOffPerSquarePerLayerCents: 6500 as Cents,
  /** Dumpster and disposal, flat per replacement. */
  disposalFlatCents: 52500 as Cents,
  /** Permit allowance, flat per replacement. */
  permitAllowanceCents: 25000 as Cents,
  /** Repair technician hourly rate. */
  repairHourlyCents: 9500 as Cents,
  /** Minimum service call for a repair. */
  repairTripChargeCents: 22500 as Cents,
  /** Default waste factor for shingles (ratio). */
  defaultWastePct: 0.1,
  /** Markup applied to material + labor cost to reach the bid price (ratio). */
  markupPct: 0.28,
} as const;

export interface RepairAddOn {
  id: string;
  label: string;
  unit: string;
  /** Installed price per unit (material + labor). */
  unitCents: Cents;
  /** Related price-list item, when there is one. */
  priceItemId?: string;
}

export const REPAIR_ADD_ONS: RepairAddOn[] = [
  { id: "pipe-boot", label: "Replace pipe boot", unit: "each", unitCents: 8500, priceItemId: "pipe-boot" },
  { id: "step-flashing", label: "Step flashing", unit: "linear ft", unitCents: 1400, priceItemId: "step-flashing" },
  { id: "counter-flashing", label: "Counter flashing", unit: "linear ft", unitCents: 1800, priceItemId: "counter-flashing" },
  { id: "ridge-cap", label: "Ridge cap", unit: "linear ft", unitCents: 900, priceItemId: "hip-ridge-cap" },
  { id: "shingle-patch", label: "Shingle patch", unit: "bundle", unitCents: 9500, priceItemId: "ridgeline-arch" },
  { id: "decking", label: "Replace decking", unit: "sheet", unitCents: 9500, priceItemId: "osb-decking" },
  { id: "box-vent", label: "Replace box vent", unit: "each", unitCents: 7500, priceItemId: "box-vent" },
  { id: "sealant", label: "Seal exposed fasteners", unit: "tube", unitCents: 2500, priceItemId: "sealant" },
];
