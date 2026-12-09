// Shared types for the demo seed data. ALL data is fictional.

/** ISO calendar date, "YYYY-MM-DD". */
export type ISODate = string;
/** Money in integer cents. */
export type Cents = number;

/** The demo's fixed "today". Never use `new Date()` for business logic. */
export const DEMO_TODAY: ISODate = "2026-11-20";

export type JobType = "replace" | "repair";
export const JOB_TYPE_LABELS: Record<JobType, string> = {
  replace: "Replacement",
  repair: "Repair",
};

export const STAGES = ["sold", "permitted", "scheduled", "built", "inspected", "invoiced", "closed"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABELS: Record<Stage, string> = {
  sold: "Sold",
  permitted: "Permitted",
  scheduled: "Scheduled",
  built: "Built",
  inspected: "Inspected",
  invoiced: "Invoiced",
  closed: "Closed",
};

export interface PM {
  id: string;
  name: string;
  firstName: string;
  initials: string;
  territory: string;
  email: string;
  phone: string;
}

export interface Job {
  /** URL id, e.g. "1001" -> /jobs/1001 */
  id: string;
  /** Display number, e.g. "J-1001" */
  number: string;
  customer: string;
  address: string;
  town: string;
  /** Municipality id (see municipalities.ts) */
  muniId: string;
  pmId: string;
  type: JobType;
  /** Roofing squares (1 sq = 100 sq ft). Replacements 12-45, repairs 1-6. */
  squares: number;
  /** Price-list item id of the shingle line used. */
  shingleItemId: string;
  /** Current stage = the last stage with a date. */
  stage: Stage;
  /** Date each stage was reached. Stages not yet reached are absent. */
  stageDates: Partial<Record<Stage, ISODate>>;
  contractCents: Cents;
}

/** Roof measurements for a replacement job (the take-off a Smart Order starts from). */
export interface JobMeasurements {
  jobId: string;
  /** Rise per 12 inches of run, e.g. 6 for 6/12. */
  pitch: number;
  ridgeLf: number;
  hipLf: number;
  rakesLf: number;
  eavesLf: number;
  valleysLf: number;
  stepFlashingLf: number;
  pipeBoots: number;
  vents: number;
}

export type MaterialOrderStatus = "draft" | "ordered" | "delivered";
export const MATERIAL_ORDER_STATUS_LABELS: Record<MaterialOrderStatus, string> = {
  draft: "Draft",
  ordered: "Ordered",
  delivered: "Delivered",
};

export interface MaterialOrderLine {
  /** Price-list item id. */
  itemId: string;
  description: string;
  category: PriceCategory;
  /** How the quantity was worked out, e.g. "220 LF / 10 ft pieces". */
  basis: string;
  qty: number;
  unit: string;
  unitCents: Cents;
  /** True when the quantity was typed over the calculated one. */
  edited: boolean;
}

/** A supplier material order built by the Smart Order form. */
export interface MaterialOrder {
  /** URL id, e.g. "7001" */
  id: string;
  /** Display number, e.g. "MO-7001" */
  number: string;
  /** Null for an order that is not tied to a job. */
  jobId: string | null;
  customer: string;
  /** Ship-to address, one line. */
  address: string;
  status: MaterialOrderStatus;
  createdOn: ISODate;
  /** True = supplier delivers to the job; false = will call at the yard. */
  delivery: boolean;
  /** Requested delivery (or pickup) date. */
  deliveryDate: ISODate;
  instructions: string;
  crewNotes: string;
  /** Notes for the supplier's yard. */
  notes: string;
  squares: number;
  pitch: number;
  wastePct: number;
  ridgeLf: number;
  hipLf: number;
  rakesLf: number;
  eavesLf: number;
  valleysLf: number;
  stepFlashingLf: number;
  /** Sales tax in basis points (750 = 7.5%). */
  taxBp: number;
  deliveryFeeCents: Cents;
  lines: MaterialOrderLine[];
}

export interface Contractor {
  id: string;
  name: string;
  trade: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  cityLine: string;
  /** Payment terms in days (Net N). */
  termsDays: number;
  since: ISODate;
}

/** Stored status. "Overdue" is derived: status "due" and dueDate < DEMO_TODAY. */
export type InvoiceStatus = "paid" | "due";

export interface InvoiceLine {
  description: string;
  qty: number;
  unit: string;
  unitCents: Cents;
}

export interface Invoice {
  /** URL id, e.g. "4101" -> /invoices/4101 */
  id: string;
  /** Display number, e.g. "INV-4101" */
  number: string;
  contractorId: string;
  jobId: string;
  issueDate: ISODate;
  dueDate: ISODate;
  paidDate: ISODate | null;
  status: InvoiceStatus;
  lines: InvoiceLine[];
  memo?: string;
}

export type PriceCategory = "Shingles" | "Underlayment" | "Ventilation" | "Flashing" | "Fasteners" | "Accessories";

export interface PriceItem {
  id: string;
  sku: string;
  name: string;
  category: PriceCategory;
  unit: string;
  priceCents: Cents;
  /** Human-readable coverage, e.g. "3 bundles per square". */
  coverage?: string;
  /** Units needed per roofing square (shingles, underlayment). For calculators. */
  unitsPerSquare?: number;
}

export interface InventoryRow {
  /** Also the DOM anchor: `/inventory/#inv-<itemId>` */
  id: string;
  itemId: string;
  /** Stock on hand now: opening count plus every move. Kept current by a trigger. */
  onHand: number;
  /** Stock before the first recorded move. */
  openingOnHand: number;
  reorderPoint: number;
  location: string;
  lastCounted: ISODate;
  /** What a unit costs the company. `null` = not priced yet (flagged, and left out of stock value). */
  unitCostCents: Cents | null;
  /** Clearing out or discontinued: never on the reorder sheet. */
  doNotReorder: boolean;
}

/** pull: warehouse to job. return: job to warehouse. adjustment: count correction. receive: supplier delivery. */
export type InventoryMoveType = "pull" | "return" | "adjustment" | "receive";

export const INVENTORY_MOVE_LABELS: Record<InventoryMoveType, string> = {
  pull: "Pulled to job",
  return: "Returned from job",
  adjustment: "Count adjustment",
  receive: "Received",
};

export interface InventoryMoveLine {
  itemId: string;
  /** Always positive for pull, return and receive. Signed difference for an adjustment. */
  qty: number;
  /** The counted quantity (adjustments only). */
  countedQty: number | null;
}

export interface InventoryMove {
  id: string;
  type: InventoryMoveType;
  movedOn: ISODate;
  /** Set for pull and return. */
  jobId: string | null;
  /** The material order a receive came from, if any. */
  orderId: string | null;
  note: string;
  lines: InventoryMoveLine[];
}

export type InspectionType = "mid-roof" | "final" | "ladder";
export type InspectionResult = "pass" | "fail";

export interface InspectionRequirement {
  type: InspectionType;
  required: boolean;
  note: string;
}

export interface InspectionLogEntry {
  id: string;
  muniId: string;
  jobId: string;
  type: InspectionType;
  date: ISODate;
  result: InspectionResult;
  /** Name of one of the municipality's inspectors. */
  inspector: string;
  note: string;
}

/** Compliance documents every contractor keeps on file. */
export type DocType = "w9" | "coi" | "workers_comp" | "agreement" | "license";
/** Display and sort order. */
export const DOC_TYPES: DocType[] = ["w9", "coi", "workers_comp", "agreement", "license"];
export const DOC_TYPE_LABELS: Record<DocType, string> = {
  w9: "W-9",
  coi: "Certificate of insurance",
  workers_comp: "Workers' compensation",
  agreement: "Subcontractor agreement",
  license: "Contractor license",
};

export interface ContractorDocument {
  contractorId: string;
  docType: DocType;
  /** Insurance carrier, for the certificate of insurance and workers' comp. */
  carrier?: string;
  /** Policy, license or agreement number. */
  reference?: string;
  /** Workers' comp only: an exemption on file instead of a certificate. */
  isExemption?: boolean;
  /** Received, issued or signed date. */
  receivedOn: ISODate;
  /** Null only for the W-9. */
  expiresOn: ISODate | null;
}

export interface License {
  name: string;
  /** Obviously fake, e.g. "DEMO-CO-24817" */
  number: string;
  issued: ISODate;
  expiration: ISODate;
}

export interface Municipality {
  id: string;
  name: string;
  county: string;
  license: License;
  codeEdition: string;
  codeNotes: string[];
  permit: {
    /** False where a re-roof needs no permit; `feeCents` is then 0. */
    required: boolean;
    feeCents: Cents;
    turnaroundDays: number;
    portal: string;
    steps: string[];
  };
  inspections: InspectionRequirement[];
  /** The municipality's building inspectors (fictional). */
  inspectors: string[];
  inspectionLog: InspectionLogEntry[];
}

export type RoleId = "admin" | "office" | "pm" | "sales" | "crew";

export interface Role {
  id: RoleId;
  name: string;
  description: string;
}

export type PermissionId =
  | "jobs.view"
  | "jobs.edit"
  | "estimates.create"
  | "ap.view"
  | "ap.markPaid"
  | "contractors.view"
  | "materials.editPrices"
  | "licensing.manage"
  | "reports.view"
  | "users.manage";

export interface Permission {
  id: PermissionId;
  label: string;
  group: string;
  description: string;
}

export type PermissionMatrix = Record<RoleId, PermissionId[]>;

export interface User {
  id: string;
  name: string;
  email: string;
  roleId: RoleId;
  active: boolean;
  lastActive: ISODate;
}
