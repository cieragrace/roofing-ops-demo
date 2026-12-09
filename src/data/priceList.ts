import type { PriceCategory, PriceItem } from "./types";

type Row = [
  id: string,
  sku: string,
  name: string,
  category: PriceCategory,
  unit: string,
  priceCents: number,
  coverage?: string,
  unitsPerSquare?: number,
];

// Summit Supply Co. (fictional) price list. Product lines are invented.
const rows: Row[] = [
  ["ridgeline-arch", "SS-1010", "Ridgeline Architectural Shingles", "Shingles", "bundle", 3850, "3 bundles per square", 3],
  ["stormcrest-ir", "SS-1020", "Stormcrest Class 4 Impact Shingles", "Shingles", "bundle", 5275, "3 bundles per square", 3],
  ["aurelia-designer", "SS-1030", "Aurelia Designer Shingles", "Shingles", "bundle", 6800, "4 bundles per square", 4],
  ["hip-ridge-cap", "SS-1110", "Hip and Ridge Cap Shingles", "Shingles", "bundle", 6200, "25 linear ft per bundle"],
  ["starter-strip", "SS-1120", "Starter Strip Shingles", "Shingles", "bundle", 4800, "105 linear ft per bundle"],
  ["synthetic-underlay", "SS-2010", "Synthetic Underlayment", "Underlayment", "roll", 8900, "10 squares per roll", 0.1],
  ["ice-water", "SS-2020", "Ice and Water Shield", "Underlayment", "roll", 7400, "2 squares per roll"],
  ["ice-water-ht", "SS-2030", "High-Temp Ice and Water Shield", "Underlayment", "roll", 11800, "2 squares per roll"],
  ["felt-30", "SS-2040", "No. 30 Roofing Felt", "Underlayment", "roll", 3100, "2 squares per roll"],
  ["high-pitch-underlay", "SS-2050", "High-Pitch Underlayment", "Underlayment", "roll", 12600, "10 squares per roll"],
  ["ridge-vent", "SS-3010", "Ridge Vent, 4 ft Section", "Ventilation", "each", 1150, "4 linear ft"],
  ["box-vent", "SS-3020", "Low-Profile Box Vent", "Ventilation", "each", 1900],
  ["turbine-vent", "SS-3030", "Turbine Vent, 12 in", "Ventilation", "each", 5800],
  ["soffit-vent", "SS-3040", "Intake Soffit Vent", "Ventilation", "each", 700],
  ["drip-edge", "SS-4010", "Drip Edge, 10 ft", "Flashing", "piece", 925, "10 linear ft"],
  ["step-flashing", "SS-4020", "Step Flashing, Bundle of 100", "Flashing", "bundle", 4600],
  ["valley-metal", "SS-4030", "W-Valley Metal, 10 ft", "Flashing", "piece", 3200, "10 linear ft"],
  ["counter-flashing", "SS-4040", "Counter Flashing, 10 ft", "Flashing", "piece", 2400, "10 linear ft"],
  ["pipe-boot", "SS-4050", "Pipe Boot, 1.5 to 3 in", "Flashing", "each", 850],
  ["pipe-boot-lead", "SS-4060", "Lead Pipe Boot, 4 in", "Flashing", "each", 3400],
  ["chimney-kit", "SS-4070", "Chimney Flashing Kit", "Flashing", "kit", 9600],
  ["coil-nails", "SS-5010", "Coil Roofing Nails, 1-1/4 in", "Fasteners", "box", 4600, "About 16 squares per box"],
  ["cap-nails", "SS-5020", "Plastic Cap Nails", "Fasteners", "pail", 2900],
  ["sealant", "SS-6010", "Roof Sealant, 10 oz Tube", "Accessories", "tube", 775],
  ["touch-up-paint", "SS-6020", "Flashing Touch-Up Paint", "Accessories", "can", 950],
  ["osb-decking", "SS-6030", "OSB Decking, 7/16 in Sheet", "Accessories", "sheet", 2100, "32 sq ft per sheet"],
  ["skylight-kit", "SS-6040", "Skylight Flashing Kit", "Accessories", "kit", 12800],
];

export const priceList: PriceItem[] = rows.map(
  ([id, sku, name, category, unit, priceCents, coverage, unitsPerSquare]) => ({
    id,
    sku,
    name,
    category,
    unit,
    priceCents,
    ...(coverage ? { coverage } : {}),
    ...(unitsPerSquare ? { unitsPerSquare } : {}),
  }),
);
