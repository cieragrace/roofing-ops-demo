// Builds public/demo.db from db/schema.sql + the fictional seed data in src/data.
// Runs before `dev` and `build` (see package.json), so the database is always fresh.
// Also copies the sql.js WebAssembly binary into public/ for the browser.
//
//   npm run db:build

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import initSqlJs, { type Database, type SqlValue } from "sql.js";
import {
  contractorDocuments,
  contractors,
  DEMO_TODAY,
  requiredDocuments,
  initialPermissionMatrix,
  inspectionLog,
  inventory,
  inventoryMoves,
  invoices,
  jobMeasurements,
  jobs,
  materialOrders,
  municipalities,
  permissions,
  pms,
  priceList,
  roles,
  STAGE_LABELS,
  STAGES,
  users,
} from "../src/data";

const root = process.cwd();
const require = createRequire(path.join(root, "package.json"));
const wasmPath = require.resolve("sql.js/dist/sql-wasm.wasm");
const outDir = path.join(root, "public");
const outFile = path.join(outDir, "demo.db");

function insertAll(db: Database, table: string, columns: string[], rows: SqlValue[][]): void {
  // Table and column names are constants from this file; values are always bound.
  const sql = `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`;
  const stmt = db.prepare(sql);
  try {
    for (const row of rows) stmt.run(row);
  } finally {
    stmt.free();
  }
}

async function main() {
  const SQL = await initSqlJs({ locateFile: () => wasmPath });
  const db = new SQL.Database();
  // Small pages keep this many-table, few-row database compact.
  db.run("PRAGMA page_size = 1024");
  db.run(readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
  db.run("BEGIN");

  insertAll(db, "meta", ["key", "value"], [["demo_today", DEMO_TODAY]]);

  insertAll(db, "pms", ["id", "name", "first_name", "initials", "territory", "email", "phone", "sort_order"],
    pms.map((p, i) => [p.id, p.name, p.firstName, p.initials, p.territory, p.email, p.phone, i + 1]));

  insertAll(db, "contractors", ["id", "name", "trade", "contact_name", "email", "phone", "address", "city_line", "terms_days", "since", "sort_order"],
    contractors.map((c, i) => [c.id, c.name, c.trade, c.contactName, c.email, c.phone, c.address, c.cityLine, c.termsDays, c.since, i + 1]));

  insertAll(db, "contractor_required_documents", ["contractor_id", "doc_type"],
    requiredDocuments.flatMap((r) => r.types.map((t): [string, string] => [r.contractorId, t])));
  insertAll(db, "contractor_documents", ["contractor_id", "doc_type", "carrier", "reference", "is_exemption", "received_on", "expires_on"],
    contractorDocuments.map((d) => [d.contractorId, d.docType, d.carrier ?? null, d.reference ?? null, d.isExemption ? 1 : 0, d.receivedOn, d.expiresOn]));

  insertAll(db, "price_items", ["id", "sku", "name", "category", "unit", "price_cents", "coverage", "units_per_square", "sort_order"],
    priceList.map((p, i) => [p.id, p.sku, p.name, p.category, p.unit, p.priceCents, p.coverage ?? null, p.unitsPerSquare ?? null, i + 1]));

  // opening_on_hand is also the starting on_hand; the trigger applies each move line below.
  insertAll(db, "inventory", ["item_id", "opening_on_hand", "on_hand", "reorder_point", "location", "last_counted", "unit_cost_cents", "do_not_reorder"],
    inventory.map((r) => [r.itemId, r.openingOnHand, r.openingOnHand, r.reorderPoint, r.location, r.lastCounted, r.unitCostCents, r.doNotReorder ? 1 : 0]));

  insertAll(db, "municipalities", ["id", "name", "county", "code_edition", "reroof_permit_required", "permit_fee_cents", "permit_turnaround_days", "permit_portal", "sort_order"],
    municipalities.map((m, i) => [m.id, m.name, m.county, m.codeEdition, m.permit.required ? 1 : 0, m.permit.feeCents, m.permit.turnaroundDays, m.permit.portal, i + 1]));

  // Inspector ids are assigned here; the seed refers to inspectors by municipality and name.
  const inspectorRows = municipalities.flatMap((m) => m.inspectors.map((name) => ({ muniId: m.id, name })));
  const inspectorId = new Map(inspectorRows.map((r, i) => [`${r.muniId}/${r.name}`, i + 1]));
  insertAll(db, "inspectors", ["id", "muni_id", "name"], inspectorRows.map((r, i) => [i + 1, r.muniId, r.name]));

  insertAll(db, "licenses", ["muni_id", "name", "number", "issued", "expiration"],
    municipalities.map((m) => [m.id, m.license.name, m.license.number, m.license.issued, m.license.expiration]));

  insertAll(db, "code_notes", ["muni_id", "position", "note"],
    municipalities.flatMap((m) => m.codeNotes.map((note, i) => [m.id, i + 1, note])));

  insertAll(db, "permit_steps", ["muni_id", "position", "step"],
    municipalities.flatMap((m) => m.permit.steps.map((step, i) => [m.id, i + 1, step])));

  insertAll(db, "inspection_requirements", ["muni_id", "type", "required", "note"],
    municipalities.flatMap((m) => m.inspections.map((r) => [m.id, r.type, r.required ? 1 : 0, r.note])));

  insertAll(db, "stages", ["id", "label", "position"], STAGES.map((s, i) => [s, STAGE_LABELS[s], i + 1]));

  insertAll(db, "jobs", ["id", "number", "customer", "address", "town", "muni_id", "pm_id", "type", "squares", "shingle_item_id", "stage", "contract_cents"],
    jobs.map((j) => [j.id, j.number, j.customer, j.address, j.town, j.muniId, j.pmId, j.type, j.squares, j.shingleItemId, j.stage, j.contractCents]));

  insertAll(db, "job_stage_events", ["job_id", "stage", "reached_on"],
    jobs.flatMap((j) => STAGES.filter((s) => j.stageDates[s]).map((s) => [j.id, s, j.stageDates[s] as string])));

  insertAll(db, "inspections", ["id", "muni_id", "job_id", "inspector_id", "type", "date", "result", "note"],
    inspectionLog.map((e) => {
      const id = inspectorId.get(`${e.muniId}/${e.inspector}`);
      if (id === undefined) throw new Error(`Inspection ${e.id}: ${e.inspector} is not an inspector for ${e.muniId}`);
      return [e.id, e.muniId, e.jobId, id, e.type, e.date, e.result, e.note];
    }));

  insertAll(db, "invoices", ["id", "number", "contractor_id", "job_id", "issue_date", "due_date", "paid_date", "status", "memo"],
    invoices.map((v) => [v.id, v.number, v.contractorId, v.jobId, v.issueDate, v.dueDate, v.paidDate, v.status, v.memo ?? null]));

  insertAll(db, "invoice_lines", ["invoice_id", "position", "description", "qty", "unit", "unit_cents"],
    invoices.flatMap((v) => v.lines.map((l, i) => [v.id, i + 1, l.description, l.qty, l.unit, l.unitCents])));

  insertAll(db, "roles", ["id", "name", "description", "sort_order"], roles.map((r, i) => [r.id, r.name, r.description, i + 1]));

  insertAll(db, "permissions", ["id", "label", "grp", "description", "sort_order"],
    permissions.map((p, i) => [p.id, p.label, p.group, p.description, i + 1]));

  insertAll(db, "role_permissions", ["role_id", "permission_id"],
    roles.flatMap((r) => initialPermissionMatrix[r.id].map((p) => [r.id, p])));

  insertAll(db, "users", ["id", "name", "email", "role_id", "active", "last_active"],
    users.map((u) => [u.id, u.name, u.email, u.roleId, u.active ? 1 : 0, u.lastActive]));

  insertAll(db, "job_measurements", ["job_id", "pitch", "ridge_lf", "hip_lf", "rakes_lf", "eaves_lf", "valleys_lf", "step_flashing_lf", "pipe_boots", "vents"],
    jobMeasurements.map((m) => [m.jobId, m.pitch, m.ridgeLf, m.hipLf, m.rakesLf, m.eavesLf, m.valleysLf, m.stepFlashingLf, m.pipeBoots, m.vents]));

  insertAll(db, "material_orders",
    ["id", "number", "job_id", "customer", "address", "status", "created_on", "delivery", "delivery_date", "instructions", "crew_notes", "notes",
      "squares", "pitch", "waste_pct", "ridge_lf", "hip_lf", "rakes_lf", "eaves_lf", "valleys_lf", "step_flashing_lf", "tax_bp", "delivery_fee_cents", "seeded"],
    materialOrders.map((o) => [o.id, o.number, o.jobId, o.customer, o.address, o.status, o.createdOn, o.delivery ? 1 : 0, o.deliveryDate, o.instructions, o.crewNotes, o.notes,
      o.squares, o.pitch, o.wastePct, o.ridgeLf, o.hipLf, o.rakesLf, o.eavesLf, o.valleysLf, o.stepFlashingLf, o.taxBp, o.deliveryFeeCents, 1]));

  insertAll(db, "material_order_lines", ["order_id", "position", "item_id", "description", "basis", "qty", "unit", "unit_cents", "edited"],
    materialOrders.flatMap((o) => o.lines.map((l, i) => [o.id, i + 1, l.itemId, l.description, l.basis, l.qty, l.unit, l.unitCents, l.edited ? 1 : 0])));

  insertAll(db, "inventory_moves", ["id", "type", "moved_on", "job_id", "order_id", "note"],
    inventoryMoves.map((m) => [m.id, m.type, m.movedOn, m.jobId, m.orderId, m.note]));
  insertAll(db, "inventory_move_lines", ["move_id", "item_id", "qty", "counted_qty"],
    inventoryMoves.flatMap((m) => m.lines.map((l) => [m.id, l.itemId, l.qty, l.countedQty])));

  db.run("COMMIT");

  const fkErrors = db.exec("PRAGMA foreign_key_check");
  if (fkErrors.length) throw new Error(`Foreign key check failed: ${JSON.stringify(fkErrors[0].values.slice(0, 5))}`);
  const integrity = db.exec("PRAGMA integrity_check")[0].values[0][0];
  if (integrity !== "ok") throw new Error(`Integrity check failed: ${String(integrity)}`);

  db.run("VACUUM");
  const bytes = db.export();
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outFile, bytes);
  copyFileSync(wasmPath, path.join(outDir, "sql-wasm.wasm"));

  // Table names here are literals from the call below, never input.
  const count = (table: string) => db.exec(`SELECT COUNT(*) FROM ${table}`)[0].values[0][0];
  console.log(
    `demo.db ${(bytes.length / 1024).toFixed(1)} KB: ${count("jobs")} jobs, ${count("invoices")} invoices, ` +
      `${count("invoice_lines")} lines, ${count("inspections")} inspections, ${count("price_items")} price items, ` +
      `${count("material_orders")} material orders, ${count("inventory_moves")} stock moves`,
  );
  db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
