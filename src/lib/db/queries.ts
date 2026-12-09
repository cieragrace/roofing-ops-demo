// Typed query layer over the in-browser SQLite database (sql.js).
//
// Rules:
//  - Every function takes the Database first and returns plain typed rows.
//  - ALL values are bound parameters ($name). Never build SQL by string
//    interpolation or concatenation of values.
//  - Optional filters use the `($x IS NULL OR col = $x)` pattern.
//  - Column aliases are camelCase so rows match the types in src/data/types.ts.
//  - Additive only: add new functions at the end of a group; do not change the
//    shape of an existing one (other sections depend on it).

import type { Database, SqlValue } from "sql.js";
import { addDays, daysBetween } from "@/lib/format";
import { documentStatus, type DocStatus } from "@/lib/selectors";
import {
  DEMO_TODAY,
  DOC_TYPE_LABELS,
  type Contractor,
  type DocType,
  type InspectionLogEntry,
  type InspectionRequirement,
  type InventoryMove,
  type InventoryMoveLine,
  type InventoryMoveType,
  type InventoryRow,
  type Invoice,
  type InvoiceLine,
  type Job,
  type JobMeasurements,
  type JobType,
  type MaterialOrder,
  type MaterialOrderLine,
  type MaterialOrderStatus,
  type Municipality,
  type Permission,
  type PermissionId,
  type PermissionMatrix,
  type PM,
  type PriceItem,
  type Role,
  type RoleId,
  type Stage,
  type User,
} from "@/data/types";
import { isPeriodKey, periodRange } from "@/lib/periods";
import { suggestedOrderQty } from "@/lib/inventory";
import { orderTotals, type OrderTotals } from "@/lib/smart-order";

type Params = Record<`$${string}`, SqlValue | undefined>;

function clean(params: Params): Record<string, SqlValue> {
  return Object.fromEntries(Object.entries(params).map(([k, v]) => [k, v ?? null]));
}

/** Run a SELECT and return every row as an object. */
export function all<T>(db: Database, sql: string, params: Params = {}): T[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(clean(params));
    const rows: T[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject() as unknown as T);
    return rows;
  } finally {
    stmt.free();
  }
}

/** Run a SELECT and return the first row, or undefined. */
export function one<T>(db: Database, sql: string, params: Params = {}): T | undefined {
  return all<T>(db, sql, params)[0];
}

/** Run an INSERT / UPDATE / DELETE. Call through `useDemoDb().write` so views refresh. */
export function exec(db: Database, sql: string, params: Params = {}): void {
  db.run(sql, clean(params));
}

/* ====================================================================== PMs */

export function getPms(db: Database): PM[] {
  return all<PM>(
    db,
    `SELECT id, name, first_name AS firstName, initials, territory, email, phone
     FROM pms ORDER BY sort_order`,
  );
}

/* ===================================================================== Jobs */

export interface JobFilter {
  pm?: string | null;
  type?: JobType | null;
  stage?: Stage | null;
  muni?: string | null;
  /** Month the roof was built, "YYYY-MM". */
  month?: string | null;
  /** Period the job was sold in: "ytd", "q1" to "q4" or "YYYY-MM" (see src/lib/periods.ts). */
  sold?: string | null;
  /** Period the roof was built in, same keys as `sold`. */
  built?: string | null;
  /** Price-list id of the shingle line. */
  shingle?: string | null;
}

/** A job plus the names most lists need. */
export interface JobRow extends Job {
  pmName: string;
  muniName: string;
  shingleName: string;
}

const JOB_WHERE = `
  ($id IS NULL OR j.id = $id)
  AND ($pm IS NULL OR j.pm_id = $pm)
  AND ($type IS NULL OR j.type = $type)
  AND ($stage IS NULL OR j.stage = $stage)
  AND ($muni IS NULL OR j.muni_id = $muni)
  AND ($month IS NULL OR EXISTS (
        SELECT 1 FROM job_stage_events b
        WHERE b.job_id = j.id AND b.stage = 'built' AND substr(b.reached_on, 1, 7) = $month))
  AND ($shingle IS NULL OR j.shingle_item_id = $shingle)
  AND ($soldFrom IS NULL OR EXISTS (
        SELECT 1 FROM job_stage_events s
        WHERE s.job_id = j.id AND s.stage = 'sold' AND s.reached_on BETWEEN $soldFrom AND $soldTo))
  AND ($builtFrom IS NULL OR EXISTS (
        SELECT 1 FROM job_stage_events b
        WHERE b.job_id = j.id AND b.stage = 'built' AND b.reached_on BETWEEN $builtFrom AND $builtTo))`;

function jobParams(filter: JobFilter, id?: string): Params {
  const sold = isPeriodKey(filter.sold) ? periodRange(filter.sold) : null;
  const built = isPeriodKey(filter.built) ? periodRange(filter.built) : null;
  return {
    $id: id, $pm: filter.pm, $type: filter.type, $stage: filter.stage, $muni: filter.muni, $month: filter.month, $shingle: filter.shingle,
    $soldFrom: sold?.from, $soldTo: sold?.to, $builtFrom: built?.from, $builtTo: built?.to,
  };
}

function loadJobs(db: Database, filter: JobFilter, id?: string): JobRow[] {
  const params = jobParams(filter, id);
  const rows = all<Omit<JobRow, "stageDates">>(
    db,
    `SELECT j.id, j.number, j.customer, j.address, j.town, j.muni_id AS muniId, j.pm_id AS pmId,
            j.type, j.squares, j.shingle_item_id AS shingleItemId, j.stage,
            j.contract_cents AS contractCents,
            p.name AS pmName, m.name AS muniName, pi.name AS shingleName
     FROM jobs j
     JOIN pms p ON p.id = j.pm_id
     JOIN municipalities m ON m.id = j.muni_id
     JOIN price_items pi ON pi.id = j.shingle_item_id
     WHERE ${JOB_WHERE}
     ORDER BY j.number DESC`,
    params,
  );
  const events = all<{ jobId: string; stage: Stage; reachedOn: string }>(
    db,
    `SELECT e.job_id AS jobId, e.stage, e.reached_on AS reachedOn
     FROM job_stage_events e JOIN jobs j ON j.id = e.job_id
     WHERE ${JOB_WHERE}`,
    params,
  );
  const dates = new Map<string, Job["stageDates"]>();
  for (const e of events) {
    const entry = dates.get(e.jobId) ?? {};
    entry[e.stage] = e.reachedOn;
    dates.set(e.jobId, entry);
  }
  return rows.map((r) => ({ ...r, stageDates: dates.get(r.id) ?? {} }));
}

/** Jobs, newest first, with optional filters. */
export function getJobs(db: Database, filter: JobFilter = {}): JobRow[] {
  return loadJobs(db, filter);
}

export function getJob(db: Database, id: string): JobRow | undefined {
  return loadJobs(db, {}, id)[0];
}

export interface PmSummary {
  pmId: string;
  name: string;
  firstName: string;
  replace: number;
  repair: number;
  total: number;
  squares: number;
  contractCents: number;
}

/** Replacement and repair counts per PM (the dashboard chart). */
export function getPmProductionSummary(db: Database): PmSummary[] {
  return all<PmSummary>(
    db,
    `SELECT p.id AS pmId, p.name, p.first_name AS firstName,
            COALESCE(SUM(j.type = 'replace'), 0) AS "replace",
            COALESCE(SUM(j.type = 'repair'), 0) AS "repair",
            COUNT(j.id) AS total,
            COALESCE(SUM(j.squares), 0) AS squares,
            COALESCE(SUM(j.contract_cents), 0) AS contractCents
     FROM pms p LEFT JOIN jobs j ON j.pm_id = p.id
     GROUP BY p.id
     ORDER BY p.sort_order`,
  );
}

export interface CompanyStats {
  roofs: number;
  pmCount: number;
  squares: number;
  replace: number;
  repair: number;
  contractCents: number;
}

export function getCompanyStats(db: Database): CompanyStats {
  return one<CompanyStats>(
    db,
    `SELECT COUNT(*) AS roofs,
            (SELECT COUNT(*) FROM pms) AS pmCount,
            COALESCE(SUM(squares), 0) AS squares,
            COALESCE(SUM(type = 'replace'), 0) AS "replace",
            COALESCE(SUM(type = 'repair'), 0) AS "repair",
            COALESCE(SUM(contract_cents), 0) AS contractCents
     FROM jobs`,
  ) as CompanyStats;
}

export interface StageSummary {
  stage: Stage;
  label: string;
  /** Jobs currently in this stage. */
  count: number;
  /** Average days jobs spent (or have spent so far) in this stage. Null for "closed". */
  avgDays: number | null;
}

/** Jobs per stage and average days in stage, company-wide or for one PM. */
export function getStageSummary(db: Database, pmId?: string | null): StageSummary[] {
  return all<StageSummary>(
    db,
    `WITH spans AS (
       SELECT e.stage,
              julianday(COALESCE(LEAD(e.reached_on) OVER (PARTITION BY e.job_id ORDER BY s.position), $today))
                - julianday(e.reached_on) AS days
       FROM job_stage_events e
       JOIN stages s ON s.id = e.stage
       JOIN jobs j ON j.id = e.job_id
       WHERE ($pm IS NULL OR j.pm_id = $pm)
     )
     SELECT s.id AS stage, s.label,
            (SELECT COUNT(*) FROM jobs j WHERE j.stage = s.id AND ($pm IS NULL OR j.pm_id = $pm)) AS count,
            CASE WHEN s.id = 'closed' THEN NULL
                 ELSE (SELECT ROUND(AVG(sp.days), 1) FROM spans sp WHERE sp.stage = s.id) END AS avgDays
     FROM stages s
     ORDER BY s.position`,
    { $pm: pmId, $today: DEMO_TODAY },
  );
}

export interface PmStageCell {
  pmId: string;
  stage: Stage;
  /** Jobs this PM currently has in this stage. */
  count: number;
  /** Average days this PM's jobs spent (or have spent so far) in the stage. Null for "closed" or no jobs. */
  avgDays: number | null;
}

/** PM x stage matrix: one cell per PM and stage, including empty cells. */
export function getPmStageMatrix(db: Database): PmStageCell[] {
  return all<PmStageCell>(
    db,
    `WITH spans AS (
       SELECT e.stage, j.pm_id AS pm_id,
              julianday(COALESCE(LEAD(e.reached_on) OVER (PARTITION BY e.job_id ORDER BY s.position), $today))
                - julianday(e.reached_on) AS days
       FROM job_stage_events e
       JOIN stages s ON s.id = e.stage
       JOIN jobs j ON j.id = e.job_id
     )
     SELECT p.id AS pmId, s.id AS stage,
            (SELECT COUNT(*) FROM jobs j WHERE j.pm_id = p.id AND j.stage = s.id) AS count,
            CASE WHEN s.id = 'closed' THEN NULL
                 ELSE (SELECT ROUND(AVG(sp.days), 1) FROM spans sp WHERE sp.pm_id = p.id AND sp.stage = s.id) END AS avgDays
     FROM pms p CROSS JOIN stages s
     ORDER BY p.sort_order, s.position`,
    { $today: DEMO_TODAY },
  );
}

export interface MonthProduction {
  /** "YYYY-MM" */
  month: string;
  replace: number;
  repair: number;
  squares: number;
  contractCents: number;
}

/** Roofs built per month (by built date). */
export function getProductionByMonth(db: Database): MonthProduction[] {
  return all<MonthProduction>(
    db,
    `SELECT substr(e.reached_on, 1, 7) AS month,
            SUM(j.type = 'replace') AS "replace",
            SUM(j.type = 'repair') AS "repair",
            SUM(j.squares) AS squares,
            SUM(j.contract_cents) AS contractCents
     FROM job_stage_events e JOIN jobs j ON j.id = e.job_id
     WHERE e.stage = 'built'
     GROUP BY month
     ORDER BY month`,
  );
}

/* ================================================================ Invoices */

export interface InvoiceFilter {
  contractorId?: string | null;
  jobId?: string | null;
  /** "overdue" = due and past its due date. */
  status?: "paid" | "due" | "overdue" | null;
}

/** An invoice with its lines, total and the names most lists need. */
export interface InvoiceRow extends Invoice {
  totalCents: number;
  contractorName: string;
  jobNumber: string;
  jobCustomer: string;
  jobAddress: string;
  jobTown: string;
}

const INVOICE_WHERE = `
  ($id IS NULL OR v.id = $id)
  AND ($contractor IS NULL OR v.contractor_id = $contractor)
  AND ($job IS NULL OR v.job_id = $job)
  AND ($status IS NULL
       OR ($status = 'overdue' AND v.status = 'due' AND v.due_date < $today)
       OR v.status = $status)`;

function invoiceParams(filter: InvoiceFilter, id?: string): Params {
  return { $id: id, $contractor: filter.contractorId, $job: filter.jobId, $status: filter.status, $today: DEMO_TODAY };
}

function loadInvoices(db: Database, filter: InvoiceFilter, id?: string): InvoiceRow[] {
  const params = invoiceParams(filter, id);
  const rows = all<Omit<InvoiceRow, "lines">>(
    db,
    `SELECT v.id, v.number, v.contractor_id AS contractorId, v.job_id AS jobId,
            v.issue_date AS issueDate, v.due_date AS dueDate, v.paid_date AS paidDate,
            v.status, v.memo, t.total_cents AS totalCents,
            c.name AS contractorName, j.number AS jobNumber, j.customer AS jobCustomer,
            j.address AS jobAddress, j.town AS jobTown
     FROM invoices v
     JOIN invoice_totals t ON t.invoice_id = v.id
     JOIN contractors c ON c.id = v.contractor_id
     JOIN jobs j ON j.id = v.job_id
     WHERE ${INVOICE_WHERE}
     ORDER BY v.due_date DESC, v.number DESC`,
    params,
  );
  const lines = all<InvoiceLine & { invoiceId: string }>(
    db,
    `SELECT l.invoice_id AS invoiceId, l.description, l.qty, l.unit, l.unit_cents AS unitCents
     FROM invoice_lines l JOIN invoices v ON v.id = l.invoice_id
     WHERE ${INVOICE_WHERE}
     ORDER BY l.invoice_id, l.position`,
    params,
  );
  const byInvoice = new Map<string, InvoiceLine[]>();
  for (const { invoiceId, ...line } of lines) {
    const list = byInvoice.get(invoiceId) ?? [];
    list.push(line);
    byInvoice.set(invoiceId, list);
  }
  return rows.map((r) => ({ ...r, memo: r.memo ?? undefined, lines: byInvoice.get(r.id) ?? [] }));
}

/** Invoices, latest due date first, with optional filters. */
export function getInvoices(db: Database, filter: InvoiceFilter = {}): InvoiceRow[] {
  return loadInvoices(db, filter);
}

export function getInvoice(db: Database, id: string): InvoiceRow | undefined {
  return loadInvoices(db, {}, id)[0];
}

export interface InvoiceTotals {
  count: number;
  paidCount: number;
  dueCount: number;
  overdueCount: number;
  paidCents: number;
  /** Everything unpaid, including overdue. */
  dueCents: number;
  overdueCents: number;
  avgCents: number;
}

const TOTALS_COLUMNS = `
  COUNT(v.id) AS count,
  COALESCE(SUM(v.status = 'paid'), 0) AS paidCount,
  COALESCE(SUM(v.status = 'due'), 0) AS dueCount,
  COALESCE(SUM(v.status = 'due' AND v.due_date < $today), 0) AS overdueCount,
  COALESCE(SUM(CASE WHEN v.status = 'paid' THEN t.total_cents END), 0) AS paidCents,
  COALESCE(SUM(CASE WHEN v.status = 'due' THEN t.total_cents END), 0) AS dueCents,
  COALESCE(SUM(CASE WHEN v.status = 'due' AND v.due_date < $today THEN t.total_cents END), 0) AS overdueCents,
  COALESCE(CAST(ROUND(AVG(t.total_cents)) AS INTEGER), 0) AS avgCents`;

/** Paid, due and overdue totals for the invoices matching the filter. */
export function getInvoiceTotals(db: Database, filter: InvoiceFilter = {}): InvoiceTotals {
  return one<InvoiceTotals>(
    db,
    `SELECT ${TOTALS_COLUMNS}
     FROM invoices v JOIN invoice_totals t ON t.invoice_id = v.id
     WHERE ${INVOICE_WHERE}`,
    invoiceParams(filter),
  ) as InvoiceTotals;
}

/** Open (unpaid) AP for one contractor in one aging bucket. */
export interface ApAgingCell {
  contractorId: string;
  contractorName: string;
  bucket: "current" | "1-30" | "31-60" | "61+";
  count: number;
  cents: number;
}

/** Open invoices summed per contractor and aging bucket (days past due as of demo today). */
export function getApAging(db: Database): ApAgingCell[] {
  return all<ApAgingCell>(
    db,
    `SELECT c.id AS contractorId, c.name AS contractorName,
            CASE WHEN julianday($today) - julianday(v.due_date) <= 0 THEN 'current'
                 WHEN julianday($today) - julianday(v.due_date) <= 30 THEN '1-30'
                 WHEN julianday($today) - julianday(v.due_date) <= 60 THEN '31-60'
                 ELSE '61+' END AS bucket,
            COUNT(v.id) AS count, SUM(t.total_cents) AS cents
     FROM invoices v
     JOIN invoice_totals t ON t.invoice_id = v.id
     JOIN contractors c ON c.id = v.contractor_id
     WHERE v.status = 'due'
     GROUP BY c.id, bucket
     ORDER BY c.sort_order`,
    { $today: DEMO_TODAY },
  );
}

/** What one contractor is owed for a pay week. */
export interface PayrollDueRow {
  contractorId: string;
  contractorName: string;
  trade: string;
  /** Open invoices whose due date falls inside the week. */
  weekCount: number;
  weekCents: number;
  /** Open invoices that were due before the week started. */
  carriedCount: number;
  carriedCents: number;
}

/** Open invoices per contractor for the pay week [weekStart, weekEnd]; later invoices are excluded. */
export function getPayrollDue(db: Database, weekStart: string, weekEnd: string): PayrollDueRow[] {
  return all<PayrollDueRow>(
    db,
    `SELECT c.id AS contractorId, c.name AS contractorName, c.trade AS trade,
            COALESCE(SUM(v.due_date >= $start), 0) AS weekCount,
            COALESCE(SUM(CASE WHEN v.due_date >= $start THEN t.total_cents END), 0) AS weekCents,
            COALESCE(SUM(v.due_date < $start), 0) AS carriedCount,
            COALESCE(SUM(CASE WHEN v.due_date < $start THEN t.total_cents END), 0) AS carriedCents
     FROM contractors c
     JOIN invoices v ON v.contractor_id = c.id AND v.status = 'due' AND v.due_date <= $end
     JOIN invoice_totals t ON t.invoice_id = v.id
     GROUP BY c.id
     ORDER BY c.sort_order`,
    { $start: weekStart, $end: weekEnd },
  );
}

/* ============================================================= Contractors */

const CONTRACTOR_COLUMNS = `
  c.id, c.name, c.trade, c.contact_name AS contactName, c.email, c.phone, c.address,
  c.city_line AS cityLine, c.terms_days AS termsDays, c.since`;

export function getContractors(db: Database): Contractor[] {
  return all<Contractor>(db, `SELECT ${CONTRACTOR_COLUMNS} FROM contractors c ORDER BY c.sort_order`);
}

export function getContractor(db: Database, id: string): Contractor | undefined {
  return one<Contractor>(db, `SELECT ${CONTRACTOR_COLUMNS} FROM contractors c WHERE c.id = $id`, { $id: id });
}

/** A contractor with their invoice totals. */
export type ContractorSummary = Contractor & InvoiceTotals;

function contractorSummaries(db: Database, id?: string): ContractorSummary[] {
  return all<ContractorSummary>(
    db,
    `SELECT ${CONTRACTOR_COLUMNS}, ${TOTALS_COLUMNS}
     FROM contractors c
     LEFT JOIN invoices v ON v.contractor_id = c.id
     LEFT JOIN invoice_totals t ON t.invoice_id = v.id
     WHERE ($id IS NULL OR c.id = $id)
     GROUP BY c.id
     ORDER BY c.sort_order`,
    { $id: id, $today: DEMO_TODAY },
  );
}

export function getContractorSummaries(db: Database): ContractorSummary[] {
  return contractorSummaries(db);
}

export function getContractorSummary(db: Database, id: string): ContractorSummary | undefined {
  return contractorSummaries(db, id)[0];
}

/* ============================================================ Contractor documents */

/** One required document for one contractor. `status` is derived from `expiresOn` and the demo's today. */
export interface ContractorDocRow {
  contractorId: string;
  contractorName: string;
  docType: DocType;
  label: string;
  status: DocStatus;
  /** Null when the document is missing. */
  documentId: number | null;
  carrier: string | null;
  reference: string | null;
  isExemption: boolean;
  receivedOn: string | null;
  expiresOn: string | null;
  /** Whole days until expiration; negative once expired. Null for a missing doc or a W-9. */
  daysLeft: number | null;
}

/**
 * Every required document type for the contractor (or all contractors) with derived status.
 * A required type with no row comes back as status "missing".
 */
export function getContractorDocuments(db: Database, contractorId?: string): ContractorDocRow[] {
  const rows = all<Omit<ContractorDocRow, "label" | "status" | "daysLeft" | "isExemption"> & { isExemption: number | null }>(
    db,
    `SELECT r.contractor_id AS contractorId, c.name AS contractorName, r.doc_type AS docType,
            d.id AS documentId, d.carrier, d.reference, d.is_exemption AS isExemption,
            d.received_on AS receivedOn, d.expires_on AS expiresOn
     FROM contractor_required_documents r
     JOIN contractors c ON c.id = r.contractor_id
     LEFT JOIN contractor_documents d ON d.contractor_id = r.contractor_id AND d.doc_type = r.doc_type
     WHERE ($id IS NULL OR r.contractor_id = $id)
     ORDER BY c.sort_order,
              CASE r.doc_type WHEN 'w9' THEN 1 WHEN 'coi' THEN 2 WHEN 'workers_comp' THEN 3 WHEN 'agreement' THEN 4 WHEN 'license' THEN 5 END`,
    { $id: contractorId },
  );
  // Ordered in SQL: contractors in their list order, then the document types in `DOC_TYPES` order.
  return rows.map((r): ContractorDocRow => {
    const missing = r.documentId === null;
    return {
      ...r,
      isExemption: r.isExemption === 1,
      label: r.isExemption === 1 ? "Workers' comp exemption" : DOC_TYPE_LABELS[r.docType],
      status: missing ? "missing" : documentStatus(r.expiresOn),
      daysLeft: r.expiresOn ? daysBetween(DEMO_TODAY, r.expiresOn) : null,
    };
  });
}

/** Documents that need attention: expiring soon, expired or missing. */
export function getComplianceIssues(db: Database): ContractorDocRow[] {
  return getContractorDocuments(db).filter((d) => d.status !== "current");
}

export interface ComplianceSummary {
  contractorId: string;
  contractorName: string;
  required: number;
  current: number;
  expiring: number;
  expired: number;
  missing: number;
  /** expiring + expired + missing */
  issues: number;
}

/** Per contractor counts of required documents by status, in contractor order. */
export function getComplianceSummaries(db: Database): ComplianceSummary[] {
  const byContractor = new Map<string, ComplianceSummary>();
  for (const d of getContractorDocuments(db)) {
    const s =
      byContractor.get(d.contractorId) ??
      { contractorId: d.contractorId, contractorName: d.contractorName, required: 0, current: 0, expiring: 0, expired: 0, missing: 0, issues: 0 };
    s.required += 1;
    s[d.status] += 1;
    if (d.status !== "current") s.issues += 1;
    byContractor.set(d.contractorId, s);
  }
  return [...byContractor.values()];
}

/* =============================================================== Materials */

export function getPriceList(db: Database): PriceItem[] {
  return all<PriceItem & { coverage: string | null; unitsPerSquare: number | null }>(
    db,
    `SELECT id, sku, name, category, unit, price_cents AS priceCents, coverage,
            units_per_square AS unitsPerSquare
     FROM price_items ORDER BY sort_order`,
  ).map((r) => ({ ...r, coverage: r.coverage ?? undefined, unitsPerSquare: r.unitsPerSquare ?? undefined }));
}

/**
 * An inventory row joined to its price-list item. `low` = at or below the reorder point.
 * `unitCostCents` is the average cost paid for the stock on the shelf (null = no cost history yet),
 * which is not the supplier's current list price. `valueCents` is on hand times that cost (0 when `unpriced`).
 */
export interface InventoryItemRow extends InventoryRow {
  sku: string;
  name: string;
  category: string;
  unit: string;
  /** The supplier's list price (the Material costs tab). Stock is valued at `unitCostCents`, the average cost paid. */
  priceCents: number;
  low: boolean;
  unpriced: boolean;
  valueCents: number;
}

export function getInventory(db: Database): InventoryItemRow[] {
  type Raw = Omit<InventoryItemRow, "low" | "unpriced" | "doNotReorder" | "valueCents"> & { low: number; doNotReorder: number };
  return all<Raw>(
    db,
    `SELECT 'inv-' || i.item_id AS id, i.item_id AS itemId, i.on_hand AS onHand, i.opening_on_hand AS openingOnHand,
            i.reorder_point AS reorderPoint, i.location, i.last_counted AS lastCounted,
            i.unit_cost_cents AS unitCostCents, i.do_not_reorder AS doNotReorder,
            p.sku, p.name, p.category, p.unit, p.price_cents AS priceCents,
            i.on_hand <= i.reorder_point AS low
     FROM inventory i JOIN price_items p ON p.id = i.item_id
     ORDER BY p.sort_order`,
  ).map((r) => ({
    ...r,
    doNotReorder: r.doNotReorder === 1,
    low: r.low === 1,
    unpriced: r.unitCostCents === null,
    valueCents: (r.unitCostCents ?? 0) * r.onHand,
  }));
}

/* ========================================================== Municipalities */

/** A municipality with license, code notes, permit steps and required inspections. */
export interface MunicipalityRow extends Omit<Municipality, "inspectionLog"> {
  jobCount: number;
}

function loadMunicipalities(db: Database, id?: string): MunicipalityRow[] {
  const p: Params = { $id: id };
  const rows = all<{
    id: string; name: string; county: string; codeEdition: string; permitRequired: number; feeCents: number;
    turnaroundDays: number; portal: string; licenseName: string; licenseNumber: string; issued: string; expiration: string; jobCount: number;
  }>(
    db,
    `SELECT m.id, m.name, m.county, m.code_edition AS codeEdition,
            m.reroof_permit_required AS permitRequired, m.permit_fee_cents AS feeCents, m.permit_turnaround_days AS turnaroundDays, m.permit_portal AS portal,
            l.name AS licenseName, l.number AS licenseNumber, l.issued, l.expiration,
            (SELECT COUNT(*) FROM jobs j WHERE j.muni_id = m.id) AS jobCount
     FROM municipalities m JOIN licenses l ON l.muni_id = m.id
     WHERE ($id IS NULL OR m.id = $id)
     ORDER BY m.sort_order`,
    p,
  );
  const notes = all<{ muniId: string; note: string }>(
    db, `SELECT muni_id AS muniId, note FROM code_notes WHERE ($id IS NULL OR muni_id = $id) ORDER BY muni_id, position`, p);
  const steps = all<{ muniId: string; step: string }>(
    db, `SELECT muni_id AS muniId, step FROM permit_steps WHERE ($id IS NULL OR muni_id = $id) ORDER BY muni_id, position`, p);
  const inspectors = all<{ muniId: string; name: string }>(
    db, `SELECT muni_id AS muniId, name FROM inspectors WHERE ($id IS NULL OR muni_id = $id) ORDER BY id`, p);
  const reqs = all<{ muniId: string; type: InspectionRequirement["type"]; required: number; note: string }>(
    db,
    `SELECT muni_id AS muniId, type, required, note FROM inspection_requirements
     WHERE ($id IS NULL OR muni_id = $id)
     ORDER BY muni_id, CASE type WHEN 'mid-roof' THEN 1 WHEN 'final' THEN 2 ELSE 3 END`,
    p,
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    county: r.county,
    license: { name: r.licenseName, number: r.licenseNumber, issued: r.issued, expiration: r.expiration },
    codeEdition: r.codeEdition,
    codeNotes: notes.filter((n) => n.muniId === r.id).map((n) => n.note),
    permit: {
      required: r.permitRequired === 1,
      feeCents: r.feeCents,
      turnaroundDays: r.turnaroundDays,
      portal: r.portal,
      steps: steps.filter((s) => s.muniId === r.id).map((s) => s.step),
    },
    inspections: reqs.filter((q) => q.muniId === r.id).map((q) => ({ type: q.type, required: q.required === 1, note: q.note })),
    inspectors: inspectors.filter((i) => i.muniId === r.id).map((i) => i.name),
    jobCount: r.jobCount,
  }));
}

export function getMunicipalities(db: Database): MunicipalityRow[] {
  return loadMunicipalities(db);
}

export function getMunicipality(db: Database, id: string): MunicipalityRow | undefined {
  return loadMunicipalities(db, id)[0];
}

/** An inspection log entry with the job it belongs to. */
export interface InspectionRow extends InspectionLogEntry {
  jobNumber: string;
  jobAddress: string;
  muniName: string;
}

/** Inspection log, newest first, for one municipality, one job, or everything. */
export function getInspectionLog(db: Database, filter: { muniId?: string | null; jobId?: string | null } = {}): InspectionRow[] {
  return all<InspectionRow>(
    db,
    `SELECT i.id, i.muni_id AS muniId, i.job_id AS jobId, i.type, i.date, i.result, n.name AS inspector, i.note,
            j.number AS jobNumber, j.address AS jobAddress, m.name AS muniName
     FROM inspections i
     JOIN inspectors n ON n.id = i.inspector_id
     JOIN jobs j ON j.id = i.job_id
     JOIN municipalities m ON m.id = i.muni_id
     WHERE ($muni IS NULL OR i.muni_id = $muni) AND ($job IS NULL OR i.job_id = $job)
     ORDER BY i.date DESC, i.id`,
    { $muni: filter.muniId, $job: filter.jobId },
  );
}

/* =================================================== Users and permissions */

export interface UserRow extends User {
  roleName: string;
}

export function getUsers(db: Database): UserRow[] {
  return all<Omit<UserRow, "active"> & { active: number }>(
    db,
    `SELECT u.id, u.name, u.email, u.role_id AS roleId, u.active, u.last_active AS lastActive, r.name AS roleName
     FROM users u JOIN roles r ON r.id = u.role_id
     ORDER BY r.sort_order, u.name`,
  ).map((u) => ({ ...u, active: u.active === 1 }));
}

export function getRoles(db: Database): Role[] {
  return all<Role>(db, `SELECT id, name, description FROM roles ORDER BY sort_order`);
}

export function getPermissions(db: Database): Permission[] {
  return all<Permission>(db, `SELECT id, label, grp AS "group", description FROM permissions ORDER BY sort_order`);
}

/** Current role -> permission ids matrix. */
export function getRolePermissions(db: Database): PermissionMatrix {
  const matrix = Object.fromEntries(getRoles(db).map((r) => [r.id, [] as PermissionId[]])) as PermissionMatrix;
  const rows = all<{ roleId: RoleId; permissionId: PermissionId }>(
    db,
    `SELECT rp.role_id AS roleId, rp.permission_id AS permissionId
     FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
     ORDER BY p.sort_order`,
  );
  for (const r of rows) matrix[r.roleId].push(r.permissionId);
  return matrix;
}

/* ================================================================== Writes */
// Call these through `useDemoDb().write(...)` or `useDemoStore()` so that
// every `useQuery` re-runs. They change only the in-memory copy.

/** Mark a due invoice paid as of the demo's today. No effect if already paid. */
export function markInvoicePaid(db: Database, id: string): void {
  exec(db, `UPDATE invoices SET status = 'paid', paid_date = $today WHERE id = $id AND status = 'due'`, {
    $id: id,
    $today: DEMO_TODAY,
  });
}

/** Grant the permission to the role if it lacks it, otherwise revoke it. */
export function togglePermission(db: Database, roleId: RoleId, permissionId: PermissionId): void {
  const p: Params = { $role: roleId, $perm: permissionId };
  const has = one(db, `SELECT 1 AS x FROM role_permissions WHERE role_id = $role AND permission_id = $perm`, p);
  if (has) exec(db, `DELETE FROM role_permissions WHERE role_id = $role AND permission_id = $perm`, p);
  else exec(db, `INSERT INTO role_permissions (role_id, permission_id) VALUES ($role, $perm)`, p);
}

/* ============================================ Licensing and report additions */

export type ScheduledInspectionResult = InspectionLogEntry["result"] | "scheduled";

/** A logged inspection, or a final inspection still waiting to happen. */
export interface InspectionScheduleRow extends Omit<InspectionRow, "result" | "inspector"> {
  result: ScheduledInspectionResult;
  /** Null until an inspector is assigned to a scheduled visit. */
  inspector: string | null;
}

/**
 * The inspection log plus upcoming final inspections: every job that is built
 * but not yet inspected shows a "scheduled" final a few days after today.
 * Newest first. Optionally limited to one municipality.
 */
export function getInspectionSchedule(db: Database, muniId?: string | null): InspectionScheduleRow[] {
  return all<InspectionScheduleRow>(
    db,
    `SELECT i.id, i.muni_id AS muniId, i.job_id AS jobId, i.type, i.date, i.result, n.name AS inspector, i.note,
            j.number AS jobNumber, j.address AS jobAddress, m.name AS muniName
     FROM inspections i
     JOIN inspectors n ON n.id = i.inspector_id
     JOIN jobs j ON j.id = i.job_id
     JOIN municipalities m ON m.id = i.muni_id
     WHERE ($muni IS NULL OR i.muni_id = $muni)
     UNION ALL
     SELECT 'sched-' || j.id, j.muni_id, j.id, 'final',
            date($today, '+' || (1 + (CAST(j.id AS INTEGER) % 5)) || ' day'),
            'scheduled', NULL, 'Final inspection scheduled.',
            j.number, j.address, m.name
     FROM jobs j JOIN municipalities m ON m.id = j.muni_id
     WHERE j.stage = 'built' AND ($muni IS NULL OR j.muni_id = $muni)
     ORDER BY 5 DESC, 1`,
    { $muni: muniId, $today: DEMO_TODAY },
  );
}

export type PermitAuditIssue = "no-permit" | "no-mid-roof" | "no-final" | "failed-final";

export interface PermitAuditRow {
  jobId: string;
  jobNumber: string;
  customer: string;
  address: string;
  town: string;
  muniId: string;
  muniName: string;
  pmId: string;
  pmName: string;
  stage: Stage;
  issue: PermitAuditIssue;
  /** Date the problem started (sold, built, or the failed inspection). */
  sinceDate: string;
  /** Whole days from that date to the demo's today. */
  daysOpen: number;
}

/**
 * Jobs with a permit or inspection gap:
 *  no-permit    sold more than 7 days ago in a municipality that requires a re-roof permit, none pulled yet
 *  no-mid-roof  replacement built in a municipality that requires a mid-roof inspection, none logged
 *  no-final     built, and no final inspection logged
 *  failed-final failed a final inspection and has not passed since
 */
export function getPermitAudit(db: Database): PermitAuditRow[] {
  const cols = `j.id AS jobId, j.number AS jobNumber, j.customer, j.address, j.town,
                j.muni_id AS muniId, m.name AS muniName, j.pm_id AS pmId, p.name AS pmName, j.stage`;
  const from = `FROM jobs j JOIN municipalities m ON m.id = j.muni_id JOIN pms p ON p.id = j.pm_id`;
  return all<PermitAuditRow>(
    db,
    `SELECT * FROM (
       SELECT ${cols}, 'no-permit' AS issue, s.reached_on AS sinceDate,
              CAST(julianday($today) - julianday(s.reached_on) AS INTEGER) AS daysOpen
       ${from} JOIN job_stage_events s ON s.job_id = j.id AND s.stage = 'sold'
       WHERE j.stage = 'sold' AND m.reroof_permit_required = 1 AND s.reached_on <= date($today, '-7 day')
       UNION ALL
       SELECT ${cols}, 'no-mid-roof', b.reached_on,
              CAST(julianday($today) - julianday(b.reached_on) AS INTEGER)
       ${from} JOIN job_stage_events b ON b.job_id = j.id AND b.stage = 'built'
       JOIN inspection_requirements r ON r.muni_id = j.muni_id AND r.type = 'mid-roof' AND r.required = 1
       WHERE j.type = 'replace'
         AND NOT EXISTS (SELECT 1 FROM inspections i WHERE i.job_id = j.id AND i.type = 'mid-roof')
       UNION ALL
       SELECT ${cols}, 'no-final', b.reached_on,
              CAST(julianday($today) - julianday(b.reached_on) AS INTEGER)
       ${from} JOIN job_stage_events b ON b.job_id = j.id AND b.stage = 'built'
       WHERE NOT EXISTS (SELECT 1 FROM inspections i WHERE i.job_id = j.id AND i.type = 'final')
       UNION ALL
       SELECT ${cols}, 'failed-final', f.date,
              CAST(julianday($today) - julianday(f.date) AS INTEGER)
       ${from} JOIN inspections f ON f.job_id = j.id AND f.type = 'final' AND f.result = 'fail'
       WHERE NOT EXISTS (SELECT 1 FROM inspections i
                         WHERE i.job_id = j.id AND i.type = 'final' AND i.result = 'pass' AND i.date >= f.date)
     ) ORDER BY daysOpen DESC, jobNumber`,
    { $today: DEMO_TODAY },
  );
}

export interface PermitCoverageRow {
  muniId: string;
  muniName: string;
  jobs: number;
  /** False where a re-roof needs no permit. */
  permitRequired: boolean;
  /** Jobs that reached the permitted stage. */
  permitted: number;
  /** Jobs with at least one passed final inspection. */
  finalsPassed: number;
  /** Failed inspections logged. */
  failures: number;
}

/** Permit and inspection coverage per municipality. */
export function getPermitCoverage(db: Database): PermitCoverageRow[] {
  return all<Omit<PermitCoverageRow, "permitRequired"> & { permitRequired: number }>(
    db,
    `SELECT m.id AS muniId, m.name AS muniName, m.reroof_permit_required AS permitRequired,
            (SELECT COUNT(*) FROM jobs j WHERE j.muni_id = m.id) AS jobs,
            (SELECT COUNT(*) FROM jobs j JOIN job_stage_events e ON e.job_id = j.id AND e.stage = 'permitted'
              WHERE j.muni_id = m.id) AS permitted,
            (SELECT COUNT(DISTINCT i.job_id) FROM inspections i
              WHERE i.muni_id = m.id AND i.type = 'final' AND i.result = 'pass') AS finalsPassed,
            (SELECT COUNT(*) FROM inspections i WHERE i.muni_id = m.id AND i.result = 'fail') AS failures
     FROM municipalities m ORDER BY m.sort_order`,
  ).map((r) => ({ ...r, permitRequired: r.permitRequired === 1 }));
}

/**
 * Record a fresh document for a required type as of the demo's today: INSERT, or UPDATE the
 * existing row (renewal). Renewable types expire a year later; the W-9 never does.
 * Carrier and reference are kept on renewal and defaulted on a first receipt.
 */
export function markDocumentReceived(db: Database, contractorId: string, docType: DocType): void {
  const stamp = DEMO_TODAY.replaceAll("-", "").slice(2);
  const insurance = docType === "coi" || docType === "workers_comp";
  exec(
    db,
    `INSERT INTO contractor_documents (contractor_id, doc_type, carrier, reference, received_on, expires_on)
     SELECT contractor_id, doc_type, $carrier, $reference, $today, $expires
     FROM contractor_required_documents WHERE contractor_id = $contractor AND doc_type = $type
     ON CONFLICT (contractor_id, doc_type) DO UPDATE SET received_on = excluded.received_on, expires_on = excluded.expires_on`,
    {
      $contractor: contractorId,
      $type: docType,
      $today: DEMO_TODAY,
      $expires: docType === "w9" ? null : addDays(DEMO_TODAY, 365),
      $carrier: insurance ? "Front Range Mutual (demo)" : null,
      $reference: `${{ w9: "W9", coi: "POL-DEMO-GL", workers_comp: "POL-DEMO-WC", agreement: "AGR-DEMO", license: "DEMO-CO-CTR" }[docType]}-${stamp}`,
    },
  );
}
/* ============================================================= Production */

/** One project manager's production in a date range. */
export interface PmProductionRow {
  pmId: string;
  name: string;
  firstName: string;
  /** Jobs sold in the range. */
  sold: number;
  /** Roofs built in the range, and the split of those. */
  built: number;
  builtReplace: number;
  builtRepair: number;
  squaresBuilt: number;
  /** Contract value of the roofs built in the range. */
  revenueBuiltCents: number;
}

/** Sold and built per project manager between two ISO dates (inclusive). Every PM gets a row. */
export function getProductionSummary(db: Database, from: string, to: string): PmProductionRow[] {
  return all<PmProductionRow>(
    db,
    `SELECT p.id AS pmId, p.name, p.first_name AS firstName,
            COALESCE(s.sold, 0) AS sold,
            COALESCE(b.built, 0) AS built,
            COALESCE(b.builtReplace, 0) AS builtReplace,
            COALESCE(b.builtRepair, 0) AS builtRepair,
            COALESCE(b.squaresBuilt, 0) AS squaresBuilt,
            COALESCE(b.revenueBuiltCents, 0) AS revenueBuiltCents
     FROM pms p
     LEFT JOIN (
       SELECT j.pm_id AS pmId, COUNT(*) AS sold
       FROM job_stage_events e JOIN jobs j ON j.id = e.job_id
       WHERE e.stage = 'sold' AND e.reached_on BETWEEN $from AND $to
       GROUP BY j.pm_id) s ON s.pmId = p.id
     LEFT JOIN (
       SELECT j.pm_id AS pmId, COUNT(*) AS built,
              SUM(j.type = 'replace') AS builtReplace, SUM(j.type = 'repair') AS builtRepair,
              SUM(j.squares) AS squaresBuilt, SUM(j.contract_cents) AS revenueBuiltCents
       FROM job_stage_events e JOIN jobs j ON j.id = e.job_id
       WHERE e.stage = 'built' AND e.reached_on BETWEEN $from AND $to
       GROUP BY j.pm_id) b ON b.pmId = p.id
     ORDER BY p.sort_order`,
    { $from: from, $to: to },
  );
}

export interface SoldBuiltMonth {
  /** "YYYY-MM" */
  month: string;
  sold: number;
  built: number;
}

/** Jobs sold and roofs built per calendar month. Months with neither are absent. */
export function getSoldBuiltByMonth(db: Database): SoldBuiltMonth[] {
  return all<SoldBuiltMonth>(
    db,
    `SELECT substr(reached_on, 1, 7) AS month,
            SUM(stage = 'sold') AS sold,
            SUM(stage = 'built') AS built
     FROM job_stage_events
     WHERE stage IN ('sold', 'built')
     GROUP BY month
     ORDER BY month`,
  );
}

export interface ProductionBreakdownRow {
  id: string;
  label: string;
  count: number;
  squares: number;
}

/** Roofs built in a date range by shingle line, most first. */
export function getBuiltByShingle(db: Database, from: string, to: string): ProductionBreakdownRow[] {
  return all<ProductionBreakdownRow>(
    db,
    `SELECT pi.id, pi.name AS label, COUNT(*) AS count, SUM(j.squares) AS squares
     FROM job_stage_events e
     JOIN jobs j ON j.id = e.job_id
     JOIN price_items pi ON pi.id = j.shingle_item_id
     WHERE e.stage = 'built' AND e.reached_on BETWEEN $from AND $to
     GROUP BY pi.id
     ORDER BY count DESC, pi.sort_order`,
    { $from: from, $to: to },
  );
}

/** Roofs built in a date range by municipality, most first. */
export function getBuiltByMunicipality(db: Database, from: string, to: string): ProductionBreakdownRow[] {
  return all<ProductionBreakdownRow>(
    db,
    `SELECT m.id, m.name AS label, COUNT(*) AS count, SUM(j.squares) AS squares
     FROM job_stage_events e
     JOIN jobs j ON j.id = e.job_id
     JOIN municipalities m ON m.id = j.muni_id
     WHERE e.stage = 'built' AND e.reached_on BETWEEN $from AND $to
     GROUP BY m.id
     ORDER BY count DESC, m.name`,
    { $from: from, $to: to },
  );
}

/* =========================================================== Smart orders */

/** The roof take-off for a job, if one is on file (replacements only). */
export function getJobMeasurements(db: Database, jobId: string): JobMeasurements | undefined {
  return one<JobMeasurements>(
    db,
    `SELECT job_id AS jobId, pitch, ridge_lf AS ridgeLf, hip_lf AS hipLf, rakes_lf AS rakesLf, eaves_lf AS eavesLf,
            valleys_lf AS valleysLf, step_flashing_lf AS stepFlashingLf, pipe_boots AS pipeBoots, vents
     FROM job_measurements WHERE job_id = $id`,
    { $id: jobId },
  );
}

/** A material order with its lines, job number and totals in integer cents. */
export interface MaterialOrderRow extends MaterialOrder, OrderTotals {
  jobNumber: string | null;
  lineCount: number;
  /** True for the sample orders in the seed; false for orders saved this session. */
  seeded: boolean;
}

function loadMaterialOrders(db: Database, filter: { id?: string | null; jobId?: string | null }): MaterialOrderRow[] {
  const params = { $id: filter.id, $jobId: filter.jobId };
  type Raw = Omit<MaterialOrderRow, "lines" | "delivery" | "seeded" | keyof OrderTotals> & { delivery: number; seeded: number; status: MaterialOrderStatus };
  const orders = all<Raw>(
    db,
    `SELECT o.id, o.number, o.job_id AS jobId, j.number AS jobNumber, o.customer, o.address, o.status,
            o.created_on AS createdOn, o.delivery, o.delivery_date AS deliveryDate, o.instructions,
            o.crew_notes AS crewNotes, o.notes, o.squares, o.pitch, o.waste_pct AS wastePct,
            o.ridge_lf AS ridgeLf, o.hip_lf AS hipLf, o.rakes_lf AS rakesLf, o.eaves_lf AS eavesLf,
            o.valleys_lf AS valleysLf, o.step_flashing_lf AS stepFlashingLf,
            o.tax_bp AS taxBp, o.delivery_fee_cents AS deliveryFeeCents, o.seeded,
            COALESCE(t.line_count, 0) AS lineCount
     FROM material_orders o
     LEFT JOIN jobs j ON j.id = o.job_id
     LEFT JOIN material_order_totals t ON t.order_id = o.id
     WHERE ($id IS NULL OR o.id = $id) AND ($jobId IS NULL OR o.job_id = $jobId)
     ORDER BY CAST(o.id AS INTEGER) DESC`,
    params,
  );
  const lines = all<Omit<MaterialOrderLine, "edited"> & { orderId: string; edited: number }>(
    db,
    `SELECT l.order_id AS orderId, l.item_id AS itemId, l.description, pi.category, l.basis, l.qty, l.unit,
            l.unit_cents AS unitCents, l.edited
     FROM material_order_lines l
     JOIN material_orders o ON o.id = l.order_id
     JOIN price_items pi ON pi.id = l.item_id
     WHERE ($id IS NULL OR o.id = $id) AND ($jobId IS NULL OR o.job_id = $jobId)
     ORDER BY l.order_id, l.position`,
    params,
  );
  const byOrder = new Map<string, MaterialOrderLine[]>();
  for (const { orderId, edited, ...line } of lines) {
    const list = byOrder.get(orderId) ?? [];
    list.push({ ...line, edited: edited === 1 });
    byOrder.set(orderId, list);
  }
  return orders.map((o) => {
    const orderLines = byOrder.get(o.id) ?? [];
    // Same rounding as the form: totals always come from orderTotals().
    return { ...o, delivery: o.delivery === 1, seeded: o.seeded === 1, lines: orderLines, ...orderTotals(orderLines, o.taxBp, o.deliveryFeeCents) };
  });
}

/** Material orders, newest first, optionally for one job. */
export function getMaterialOrders(db: Database, filter: { jobId?: string | null } = {}): MaterialOrderRow[] {
  return loadMaterialOrders(db, filter);
}

export function getMaterialOrder(db: Database, id: string): MaterialOrderRow | undefined {
  return loadMaterialOrders(db, { id })[0];
}

/** What the Smart Order form saves. The id, number, status and date are assigned here. */
export type MaterialOrderDraft = Omit<MaterialOrder, "id" | "number" | "status" | "createdOn">;

/**
 * INSERT one draft order and its lines in a transaction, and return the new id.
 * Lines without a quantity are skipped; an order with no lines is rejected.
 */
export function saveMaterialOrder(db: Database, draft: MaterialOrderDraft): string {
  const lines = draft.lines.filter((l) => Number.isInteger(l.qty) && l.qty > 0);
  if (!lines.length) throw new Error("A material order needs at least one line with a quantity.");
  db.run("BEGIN");
  try {
    const next = one<{ id: number }>(db, "SELECT COALESCE(MAX(CAST(id AS INTEGER)), 7000) + 1 AS id FROM material_orders");
    const id = String(next?.id ?? 7001);
    exec(
      db,
      `INSERT INTO material_orders
         (id, number, job_id, customer, address, status, created_on, delivery, delivery_date, instructions, crew_notes, notes,
          squares, pitch, waste_pct, ridge_lf, hip_lf, rakes_lf, eaves_lf, valleys_lf, step_flashing_lf, tax_bp, delivery_fee_cents, seeded)
       VALUES
         ($id, $number, $jobId, $customer, $address, 'draft', $today, $delivery, $deliveryDate, $instructions, $crewNotes, $notes,
          $squares, $pitch, $wastePct, $ridgeLf, $hipLf, $rakesLf, $eavesLf, $valleysLf, $stepFlashingLf, $taxBp, $deliveryFeeCents, 0)`,
      {
        $id: id, $number: `MO-${id}`, $jobId: draft.jobId, $customer: draft.customer.trim(), $address: draft.address.trim(), $today: DEMO_TODAY,
        $delivery: draft.delivery ? 1 : 0, $deliveryDate: draft.deliveryDate, $instructions: draft.instructions.trim(),
        $crewNotes: draft.crewNotes.trim(), $notes: draft.notes.trim(), $squares: draft.squares, $pitch: draft.pitch, $wastePct: draft.wastePct,
        $ridgeLf: draft.ridgeLf, $hipLf: draft.hipLf, $rakesLf: draft.rakesLf, $eavesLf: draft.eavesLf, $valleysLf: draft.valleysLf,
        $stepFlashingLf: draft.stepFlashingLf, $taxBp: draft.taxBp, $deliveryFeeCents: draft.delivery ? draft.deliveryFeeCents : 0,
      },
    );
    lines.forEach((l, i) =>
      exec(
        db,
        `INSERT INTO material_order_lines (order_id, position, item_id, description, basis, qty, unit, unit_cents, edited)
         VALUES ($orderId, $position, $itemId, $description, $basis, $qty, $unit, $unitCents, $edited)`,
        { $orderId: id, $position: i + 1, $itemId: l.itemId, $description: l.description, $basis: l.basis, $qty: l.qty, $unit: l.unit, $unitCents: l.unitCents, $edited: l.edited ? 1 : 0 },
      ),
    );
    db.run("COMMIT");
    return id;
  } catch (err) {
    db.run("ROLLBACK");
    throw err;
  }
}

/* ====================================================== Inventory and moves */

export interface InventorySummary {
  items: number;
  /** At or below the reorder point (includes do-not-reorder items). */
  low: number;
  /** On hand times unit cost, priced items only, in cents. */
  valueCents: number;
  /** Items with no unit cost yet. */
  unpriced: number;
}

export function getInventorySummary(db: Database): InventorySummary {
  return (
    one<InventorySummary>(
      db,
      `SELECT COUNT(*) AS items, COALESCE(SUM(on_hand <= reorder_point), 0) AS low,
              COALESCE(SUM(on_hand * COALESCE(unit_cost_cents, 0)), 0) AS valueCents,
              COALESCE(SUM(unit_cost_cents IS NULL), 0) AS unpriced
       FROM inventory`,
    ) ?? { items: 0, low: 0, valueCents: 0, unpriced: 0 }
  );
}

export interface StockValueRow {
  category: string;
  items: number;
  qty: number;
  valueCents: number;
  /** Items in the category with no unit cost, so the value is understated. */
  unpriced: number;
}

/** Quantity and value per price-list category, in price-list order. */
export function getStockValueByCategory(db: Database): StockValueRow[] {
  return all<StockValueRow>(
    db,
    `SELECT p.category, COUNT(*) AS items, SUM(i.on_hand) AS qty,
            SUM(i.on_hand * COALESCE(i.unit_cost_cents, 0)) AS valueCents,
            SUM(i.unit_cost_cents IS NULL) AS unpriced
     FROM inventory i JOIN price_items p ON p.id = i.item_id
     GROUP BY p.category ORDER BY MIN(p.sort_order)`,
  );
}

export interface ReorderRow {
  itemId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  onHand: number;
  reorderPoint: number;
  suggestedQty: number;
  unitCostCents: number | null;
  /** Suggested quantity times unit cost; null when the item is not priced. */
  lineCents: number | null;
}

/** Items at or below the reorder point, never the do-not-reorder ones. */
export function getReorderList(db: Database): ReorderRow[] {
  return all<Omit<ReorderRow, "suggestedQty" | "lineCents">>(
    db,
    `SELECT i.item_id AS itemId, p.sku, p.name, p.category, p.unit, i.on_hand AS onHand,
            i.reorder_point AS reorderPoint, i.unit_cost_cents AS unitCostCents
     FROM inventory i JOIN price_items p ON p.id = i.item_id
     WHERE i.on_hand <= i.reorder_point AND i.do_not_reorder = 0
     ORDER BY p.sort_order`,
  ).map((r) => {
    const suggestedQty = suggestedOrderQty(r.onHand, r.reorderPoint);
    return { ...r, suggestedQty, lineCents: r.unitCostCents === null ? null : suggestedQty * r.unitCostCents };
  });
}

export interface InventoryMoveLineRow extends InventoryMoveLine {
  name: string;
  unit: string;
}

export interface InventoryMoveRow extends Omit<InventoryMove, "lines"> {
  lines: InventoryMoveLineRow[];
  jobNumber: string | null;
  jobCustomer: string | null;
  orderNumber: string | null;
  /** True for the sample orders in the seed (they have static pages); see `orderHref`. */
  orderSeeded: boolean;
}

export interface InventoryMoveFilter {
  jobId?: string | null;
  orderId?: string | null;
  itemId?: string | null;
  limit?: number | null;
}

/** Stock moves with their lines, newest first. */
export function getInventoryMoves(db: Database, filter: InventoryMoveFilter = {}): InventoryMoveRow[] {
  const params = { $jobId: filter.jobId, $orderId: filter.orderId, $itemId: filter.itemId };
  const where = `($jobId IS NULL OR m.job_id = $jobId) AND ($orderId IS NULL OR m.order_id = $orderId)
    AND ($itemId IS NULL OR EXISTS (SELECT 1 FROM inventory_move_lines x WHERE x.move_id = m.id AND x.item_id = $itemId))`;
  const moves = all<Omit<InventoryMoveRow, "lines" | "orderSeeded"> & { orderSeeded: number | null }>(
    db,
    `SELECT m.id, m.type, m.moved_on AS movedOn, m.job_id AS jobId, j.number AS jobNumber, j.customer AS jobCustomer,
            m.order_id AS orderId, o.number AS orderNumber, COALESCE(o.seeded, 0) AS orderSeeded, m.note
     FROM inventory_moves m
     LEFT JOIN jobs j ON j.id = m.job_id
     LEFT JOIN material_orders o ON o.id = m.order_id
     WHERE ${where}
     ORDER BY m.moved_on DESC, CAST(m.id AS INTEGER) DESC
     LIMIT $limit`,
    { ...params, $limit: filter.limit ?? -1 },
  );
  const lines = all<InventoryMoveLineRow & { moveId: string }>(
    db,
    `SELECT l.move_id AS moveId, l.item_id AS itemId, l.qty, l.counted_qty AS countedQty, p.name, p.unit
     FROM inventory_move_lines l
     JOIN inventory_moves m ON m.id = l.move_id
     JOIN price_items p ON p.id = l.item_id
     WHERE ${where}
     ORDER BY l.move_id, p.sort_order`,
    params,
  );
  const byMove = new Map<string, InventoryMoveLineRow[]>();
  for (const { moveId, ...line } of lines) byMove.set(moveId, [...(byMove.get(moveId) ?? []), line]);
  return moves.map((m) => ({ ...m, orderSeeded: m.orderSeeded === 1, lines: byMove.get(m.id) ?? [] }));
}

export interface MoveInput {
  type: Extract<InventoryMoveType, "pull" | "return">;
  jobId: string;
  /** ISO date; defaults to the demo date. */
  movedOn?: string;
  note?: string;
  lines: { itemId: string; qty: number }[];
}

function nextMoveId(db: Database): string {
  const next = one<{ id: number }>(db, "SELECT COALESCE(MAX(CAST(id AS INTEGER)), 8000) + 1 AS id FROM inventory_moves");
  return String(next?.id ?? 8001);
}

/** Runs `fn` in a transaction and rolls back (re-throwing) if it fails. */
function inTransaction<T>(db: Database, fn: () => T): T {
  db.run("BEGIN");
  try {
    const result = fn();
    db.run("COMMIT");
    return result;
  } catch (err) {
    db.run("ROLLBACK");
    throw err;
  }
}

function insertMove(db: Database, move: { id: string; type: InventoryMoveType; movedOn: string; jobId: string | null; orderId: string | null; note: string }): void {
  exec(
    db,
    "INSERT INTO inventory_moves (id, type, moved_on, job_id, order_id, note) VALUES ($id, $type, $movedOn, $jobId, $orderId, $note)",
    { $id: move.id, $type: move.type, $movedOn: move.movedOn, $jobId: move.jobId, $orderId: move.orderId, $note: move.note },
  );
}

function insertMoveLine(db: Database, moveId: string, itemId: string, qty: number, countedQty: number | null = null): void {
  // The trigger on this table changes on hand.
  exec(db, "INSERT INTO inventory_move_lines (move_id, item_id, qty, counted_qty) VALUES ($moveId, $itemId, $qty, $countedQty)", {
    $moveId: moveId, $itemId: itemId, $qty: qty, $countedQty: countedQty,
  });
}

/** What a job still holds from the warehouse: pulls minus returns per item, for items above zero. */
export function getJobNetPulled(db: Database, jobId: string): { itemId: string; qty: number }[] {
  return all<{ itemId: string; qty: number }>(
    db,
    `SELECT l.item_id AS itemId, SUM(CASE m.type WHEN 'pull' THEN l.qty ELSE -l.qty END) AS qty
     FROM inventory_move_lines l
     JOIN inventory_moves m ON m.id = l.move_id
     WHERE m.job_id = $jobId AND m.type IN ('pull', 'return')
     GROUP BY l.item_id
     HAVING SUM(CASE m.type WHEN 'pull' THEN l.qty ELSE -l.qty END) > 0`,
    { $jobId: jobId },
  );
}

/**
 * Log a pull (warehouse to job) or a return (job to warehouse). Duplicate items are added together.
 * A pull larger than the stock on hand, or a return larger than what the job has pulled and not
 * yet returned, is rejected and nothing is written. Returns the new move id.
 */
export function logInventoryMove(db: Database, input: MoveInput): string {
  const merged = new Map<string, number>();
  for (const l of input.lines) {
    if (!Number.isInteger(l.qty) || l.qty <= 0) throw new Error("Each quantity must be a whole number above zero.");
    merged.set(l.itemId, (merged.get(l.itemId) ?? 0) + l.qty);
  }
  if (!merged.size) throw new Error("Add at least one item.");
  return inTransaction(db, () => {
    if (input.type === "pull") {
      for (const [itemId, qty] of merged) {
        const row = one<{ onHand: number; name: string }>(
          db,
          "SELECT i.on_hand AS onHand, p.name FROM inventory i JOIN price_items p ON p.id = i.item_id WHERE i.item_id = $id",
          { $id: itemId },
        );
        if (!row) throw new Error(`${itemId} is not a stocked item.`);
        if (qty > row.onHand) throw new Error(`Only ${row.onHand} of ${row.name} on hand.`);
      }
    } else {
      const pulled = new Map(getJobNetPulled(db, input.jobId).map((r) => [r.itemId, r.qty]));
      for (const [itemId, qty] of merged) {
        const row = one<{ name: string }>(db, "SELECT p.name FROM inventory i JOIN price_items p ON p.id = i.item_id WHERE i.item_id = $id", { $id: itemId });
        if (!row) throw new Error(`${itemId} is not a stocked item.`);
        const left = pulled.get(itemId) ?? 0;
        if (qty > left) throw new Error(left ? `Only ${left} of ${row.name} left to return for this job.` : `${row.name} has not been pulled to this job.`);
      }
    }
    const id = nextMoveId(db);
    insertMove(db, { id, type: input.type, movedOn: input.movedOn ?? DEMO_TODAY, jobId: input.jobId, orderId: null, note: (input.note ?? "").trim() });
    for (const [itemId, qty] of merged) insertMoveLine(db, id, itemId, qty);
    return id;
  });
}

export interface CountResult {
  moveId: string;
  /** Counted minus what the system had. Negative = stock was short. */
  difference: number;
}

/** Save a physical count as an `adjustment` move. A count that matches stock on hand writes nothing and is rejected. */
export function recordCount(db: Database, input: { itemId: string; counted: number; movedOn?: string; note?: string }): CountResult {
  if (!Number.isInteger(input.counted) || input.counted < 0) throw new Error("The count must be a whole number, zero or more.");
  return inTransaction(db, () => {
    const row = one<{ onHand: number }>(db, "SELECT on_hand AS onHand FROM inventory WHERE item_id = $id", { $id: input.itemId });
    if (!row) throw new Error(`${input.itemId} is not a stocked item.`);
    const difference = input.counted - row.onHand;
    if (difference === 0) throw new Error("The count matches stock on hand, so there is nothing to adjust.");
    const id = nextMoveId(db);
    insertMove(db, { id, type: "adjustment", movedOn: input.movedOn ?? DEMO_TODAY, jobId: null, orderId: null, note: (input.note ?? "Count adjustment").trim() });
    insertMoveLine(db, id, input.itemId, difference, input.counted);
    return { moveId: id, difference };
  });
}

export interface ReceiveResult {
  /** The receive move, or null when nothing was stocked or the order was already delivered. */
  moveId: string | null;
  /** True when the order was already delivered: nothing was changed. */
  alreadyReceived: boolean;
  received: { itemId: string; name: string; qty: number; unit: string }[];
  /** Order lines for items that are not stock-tracked (special order). */
  skipped: { description: string; qty: number }[];
}

/**
 * Mark an order delivered and receive its stocked lines into inventory, in one transaction.
 * Safe to call twice: a delivered order is left alone, so stock can never be received twice
 * (the unique index on `inventory_moves.order_id` backs this up). Lines for items that are not
 * stock-tracked are skipped and reported.
 */
export function receiveMaterialOrder(db: Database, orderId: string): ReceiveResult {
  const order = one<{ number: string; status: MaterialOrderStatus }>(db, "SELECT number, status FROM material_orders WHERE id = $id", { $id: orderId });
  if (!order) throw new Error(`No material order ${orderId}.`);
  if (order.status === "delivered") return { moveId: null, alreadyReceived: true, received: [], skipped: [] };
  return inTransaction(db, () => {
    const received = all<ReceiveResult["received"][number]>(
      db,
      `SELECT l.item_id AS itemId, p.name, SUM(l.qty) AS qty, p.unit
       FROM material_order_lines l
       JOIN inventory i ON i.item_id = l.item_id
       JOIN price_items p ON p.id = l.item_id
       WHERE l.order_id = $id GROUP BY l.item_id ORDER BY p.sort_order`,
      { $id: orderId },
    );
    const skipped = all<ReceiveResult["skipped"][number]>(
      db,
      `SELECT l.description, l.qty FROM material_order_lines l
       WHERE l.order_id = $id AND l.item_id NOT IN (SELECT item_id FROM inventory) ORDER BY l.position`,
      { $id: orderId },
    );
    let moveId: string | null = null;
    if (received.length) {
      moveId = nextMoveId(db);
      insertMove(db, { id: moveId, type: "receive", movedOn: DEMO_TODAY, jobId: null, orderId, note: `Order ${order.number} delivered` });
      for (const r of received) insertMoveLine(db, moveId, r.itemId, r.qty);
    }
    exec(db, "UPDATE material_orders SET status = 'delivered' WHERE id = $id", { $id: orderId });
    return { moveId, alreadyReceived: false, received, skipped };
  });
}
