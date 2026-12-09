// Smoke test for the query layer: opens public/demo.db with sql.js in Node and
// runs every read and write in src/lib/db/queries.ts.
//
//   npm run db:check

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import initSqlJs from "sql.js";
import { contractorDocuments, contractors, DEMO_TODAY, inventory, inventoryMoves, invoices, jobMeasurements, jobs, materialOrders, municipalities, permissions, pms, priceList, requiredDocuments, roles, SPECIAL_ORDER_ITEM_IDS, users } from "../src/data";
import { buildReplacement } from "../src/components/estimating/bid";
import { COMPANY, SUPPLIER } from "../src/data/company";
import { DOC_TYPES } from "../src/data/types";
import { periodDisplayRange, periodRange } from "../src/lib/periods";
import * as so from "../src/lib/smart-order";
import * as q from "../src/lib/db/queries";

async function main() {
  const SQL = await initSqlJs();
  const db = new SQL.Database(readFileSync(path.join(process.cwd(), "public", "demo.db")));
  db.run("PRAGMA foreign_keys = ON");

  // Reads match the seed data.
  assert.equal(q.getPms(db).length, pms.length);
  assert.equal(q.getJobs(db).length, jobs.length);
  assert.equal(q.getJobs(db, { type: "repair" }).length, jobs.filter((j) => j.type === "repair").length);
  const sample = jobs[jobs.length - 1];
  assert.deepEqual(q.getJob(db, sample.id)?.stageDates, sample.stageDates);
  assert.equal(q.getJob(db, "does-not-exist"), undefined);

  const stats = q.getCompanyStats(db);
  assert.equal(stats.roofs, jobs.length);
  assert.equal(stats.replace + stats.repair, jobs.length);
  assert.equal(q.getPmProductionSummary(db).reduce((a, r) => a + r.total, 0), jobs.length);

  const stages = q.getStageSummary(db);
  assert.equal(stages.reduce((a, s) => a + s.count, 0), jobs.length);
  assert.equal(stages.at(-1)?.avgDays, null);
  const built = q.getProductionByMonth(db);
  assert.equal(built.reduce((a, m) => a + m.replace + m.repair, 0), jobs.filter((j) => j.stageDates.built).length);
  assert.equal(q.getJobs(db, { month: built[0].month }).length, built[0].replace + built[0].repair);

  assert.equal(q.getInvoices(db).length, invoices.length);
  assert.equal(q.getContractorSummaries(db).reduce((a, c) => a + c.count, 0), invoices.length);
  assert.equal(q.getContractors(db).length, contractors.length);
  for (const c of contractors) {
    assert.equal(q.getContractor(db, c.id)?.name, c.name);
    assert.equal(q.getContractorSummary(db, c.id)?.count, q.getInvoices(db, { contractorId: c.id }).length);
  }
  // Invoice totals are integer cents and match the line items.
  for (const inv of q.getInvoices(db)) {
    assert.ok(Number.isInteger(inv.totalCents));
    assert.equal(inv.totalCents, inv.lines.reduce((n, l) => n + Math.round(l.qty * l.unitCents), 0));
  }
  assert.equal(q.getPriceList(db).length, priceList.length);
  assert.equal(q.getInventory(db).length, priceList.length - SPECIAL_ORDER_ITEM_IDS.length);
  // Inventory: on hand is the opening count plus every move line (a pull takes stock out), and the seed agrees.
  const drift = q.all<{ itemId: string }>(
    db,
    `SELECT i.item_id AS itemId FROM inventory i
     WHERE i.on_hand <> i.opening_on_hand + COALESCE((
       SELECT SUM(CASE m.type WHEN 'pull' THEN -l.qty ELSE l.qty END)
       FROM inventory_move_lines l JOIN inventory_moves m ON m.id = l.move_id WHERE l.item_id = i.item_id), 0)`,
  );
  assert.deepEqual(drift, []);
  assert.deepEqual(q.getInventory(db).map((r) => [r.itemId, r.onHand]), inventory.map((r) => [r.itemId, r.onHand]));
  assert.equal(q.all(db, "SELECT 1 FROM inventory_moves").length, inventoryMoves.length);
  assert.ok(inventoryMoves.length >= 15 && inventoryMoves.every((m) => m.movedOn <= DEMO_TODAY));
  assert.deepEqual(new Set(inventoryMoves.map((m) => m.type)), new Set(["pull", "return", "adjustment", "receive"]));
  assert.equal(q.getMunicipalities(db).length, municipalities.length);
  assert.equal(q.getMunicipality(db, "golden")?.permit.steps.length, 5);
  assert.equal(q.getInspectionLog(db).length, municipalities.reduce((a, m) => a + m.inspectionLog.length, 0));
  assert.equal(q.getUsers(db).length, users.length);
  assert.equal(q.getRoles(db).length, roles.length);
  assert.equal(q.getPermissions(db).length, permissions.length);

  // AP aging buckets add up to everything unpaid; payroll rows never exceed it.
  const aging = q.getApAging(db);
  assert.equal(aging.reduce((n, c) => n + c.cents, 0), q.getInvoiceTotals(db).dueCents);
  const payroll = q.getPayrollDue(db, "2026-11-16", "2026-11-22");
  assert.ok(payroll.reduce((n, r) => n + r.weekCents + r.carriedCents, 0) <= q.getInvoiceTotals(db).dueCents);
  // The PM x stage matrix covers every PM and stage, and its counts add up to the job total.
  const matrix = q.getPmStageMatrix(db);
  assert.equal(matrix.length, q.getPms(db).length * q.getStageSummary(db).length);
  assert.equal(matrix.reduce((a, c) => a + c.count, 0), q.getCompanyStats(db).roofs);

  // Mark Paid moves exactly one invoice from due to paid, once.
  const before = q.getInvoiceTotals(db);
  const due = q.getInvoices(db, { status: "due" })[0];
  q.markInvoicePaid(db, due.id);
  q.markInvoicePaid(db, due.id);
  const after = q.getInvoiceTotals(db);
  assert.equal(after.dueCount, before.dueCount - 1);
  assert.equal(before.dueCents - after.dueCents, due.totalCents);
  assert.equal(after.paidCents - before.paidCents, due.totalCents);
  assert.equal(q.getInvoice(db, due.id)?.status, "paid");

  // Toggling a permission twice is a round trip.
  const start = q.getRolePermissions(db).crew;
  q.togglePermission(db, "crew", "ap.view");
  assert.ok(q.getRolePermissions(db).crew.includes("ap.view"));
  q.togglePermission(db, "crew", "ap.view");
  assert.deepEqual(q.getRolePermissions(db).crew, start);

  // Constraints hold: a paid invoice must have a paid date.
  assert.throws(() => db.run("UPDATE invoices SET paid_date = NULL WHERE id = $id", { $id: due.id }));

  // Permit rules and inspectors come from the database.
  const munis = q.getMunicipalities(db);
  assert.ok(munis.some((m) => !m.permit.required), "one municipality should not require a re-roof permit");
  assert.ok(munis.every((m) => m.permit.required || m.permit.feeCents === 0));
  for (const m of munis) {
    assert.ok(q.getInspectionLog(db, { muniId: m.id }).every((r) => m.inspectors.includes(r.inspector)));
  }
  const noPermit = new Set(munis.filter((m) => !m.permit.required).map((m) => m.id));
  assert.ok(q.getPermitAudit(db).every((r) => r.issue !== "no-permit" || !noPermit.has(r.muniId)));
  assert.ok(q.getInspectionSchedule(db).every((r) => (r.result === "scheduled") === (r.inspector === null)));

  // Licensing and report additions.
  assert.equal(q.getInspectionSchedule(db).length, q.getInspectionLog(db).length + q.getJobs(db, { stage: "built" }).length);
  assert.ok(q.getInspectionSchedule(db, "lakewood").every((r) => r.muniId === "lakewood"));
  for (const row of q.getPermitAudit(db)) assert.ok(q.getJob(db, row.jobId));
  assert.equal(q.getPermitCoverage(db).reduce((a, r) => a + r.jobs, 0), jobs.length);

  // Contractor compliance documents.
  const docRows = q.getContractorDocuments(db);
  assert.equal(docRows.length, requiredDocuments.reduce((a, r) => a + r.types.length, 0));
  assert.equal(docRows.filter((d) => d.status !== "missing").length, contractorDocuments.length);
  const docStatus = (cid: string, type: string) => q.getContractorDocuments(db, cid).find((d) => d.docType === type);
  assert.equal(docStatus("aspen-ash", "coi")?.status, "expiring");
  assert.equal(docStatus("aspen-ash", "coi")?.daysLeft, 12);
  assert.equal(docStatus("lantern-hill", "workers_comp")?.status, "expired");
  assert.equal(docStatus("wren-thistle", "w9")?.status, "missing");
  assert.equal(docStatus("copper-finch", "agreement")?.status, "missing");
  assert.equal(docStatus("copper-finch", "workers_comp")?.status, "expiring");
  assert.equal(docStatus("marigold-metal", "workers_comp")?.isExemption, true);
  assert.equal(docStatus("marigold-metal", "license"), undefined, "license only where the trade needs one");
  const summaries = q.getComplianceSummaries(db);
  assert.equal(summaries.length, contractors.length);
  assert.equal(summaries.filter((s) => s.issues === 0).length, 2);
  assert.equal(summaries.reduce((a, s) => a + s.issues, 0), q.getComplianceIssues(db).length);
  assert.equal(summaries.find((s) => s.contractorId === "copper-finch")?.issues, 2);

  // Documents come back grouped by contractor in list order, each contractor's types in DOC_TYPES order.
  assert.deepEqual(
    docRows.map((d) => `${d.contractorId}/${d.docType}`),
    requiredDocuments.flatMap((r) => DOC_TYPES.filter((t) => r.types.includes(t)).map((t) => `${r.contractorId}/${t}`)),
  );
  assert.deepEqual(requiredDocuments.map((r) => r.contractorId), contractors.map((c) => c.id), "required documents are listed in contractor order");

  // Mark received: a missing W-9 is inserted, an expired certificate is renewed; both turn current.
  q.markDocumentReceived(db, "wren-thistle", "w9");
  assert.equal(docStatus("wren-thistle", "w9")?.status, "current");
  assert.equal(docStatus("wren-thistle", "w9")?.expiresOn, null);
  q.markDocumentReceived(db, "lantern-hill", "workers_comp");
  assert.equal(docStatus("lantern-hill", "workers_comp")?.status, "current");
  assert.equal(docStatus("lantern-hill", "workers_comp")?.reference, "POL-DEMO-WC-31650", "renewal keeps the policy number");
  q.markDocumentReceived(db, "copper-finch", "agreement");
  assert.equal(docStatus("copper-finch", "agreement")?.status, "current");
  assert.equal(q.getContractorDocuments(db).length, docRows.length, "marking received never adds a requirement");
  assert.equal(q.getComplianceSummaries(db).reduce((a, s) => a + s.issues, 0), summaries.reduce((a, s) => a + s.issues, 0) - 3);
  // A type a contractor does not need is ignored, and the table refuses stray documents.
  q.markDocumentReceived(db, "marigold-metal", "license");
  assert.equal(docStatus("marigold-metal", "license"), undefined);
  assert.throws(() => db.run("INSERT INTO contractor_documents (contractor_id, doc_type, received_on, expires_on) VALUES ('marigold-metal', 'license', '2026-01-01', '2027-01-01')"));
  assert.throws(() => db.run("UPDATE contractor_documents SET expires_on = NULL WHERE doc_type = 'coi'"));
  // ---- Smart Order rules (pure functions in src/lib/smart-order.ts).
  // Bundles always round up; squares within 0.01 of a whole square stay clean.
  // Estimating orders the same bundles as Smart Order: 50 sq + 10% is exactly 165 bundles, not 166.
  const bid50 = buildReplacement({ squares: 50, pitchId: "walkable", layers: 1, shingleId: "ridgeline-arch", wastePct: 10, iceWaterLf: 0, dripEdgeLf: 0, ridgeVentLf: 0, redeckSheets: 0, overheadPct: 28, taxPct: 7.5 }, priceList);
  assert.equal(bid50.lines.find((l) => l.id === "ridgeline-arch")?.qty, so.bundlesForSquares(so.orderSquaresFor(50, 10), 3));
  assert.equal(bid50.lines.find((l) => l.id === "ridgeline-arch")?.qty, 165);
  // Percent labels keep up to two decimals.
  assert.deepEqual([725, 750, 700, 1000, 0].map((bp) => so.percentLabel(bp / 100)), ["7.25%", "7.5%", "7%", "10%", "0%"]);
  assert.equal(so.bundlesForSquares(32.1, 3), 97);
  assert.equal(so.bundlesForSquares(32, 3), 96);
  assert.equal(so.bundlesForSquares(32.01, 3), 96);
  assert.equal(so.bundlesForSquares(31.99, 3), 96);
  assert.equal(so.bundlesForSquares(32.011, 3), 97);
  assert.equal(so.bundlesForSquares(32.34, 3), 98);
  assert.equal(so.bundlesForSquares(10.2, 4), 41);
  assert.equal(so.bundlesForSquares(0, 3), 0);
  assert.equal(so.bundlesForSquares(Number.NaN, 3), 0);
  assert.equal(so.bundlesForSquares(-5, 3), 0);
  // 30 sq + 10% is 33.000000000000004 in floating point: still 33 squares, 99 bundles.
  assert.equal(so.orderSquaresFor(30, 10), 33);
  assert.equal(so.bundlesForSquares(so.orderSquaresFor(30, 10), 3), 99);
  // Waste by pitch band, and the steep-pitch switch at 7/12.
  assert.deepEqual([4, 6, 7, 9, 10, 12].map(so.wastePctForPitch), [10, 10, 12, 12, 15, 15]);
  assert.deepEqual([6, 7, 8].map(so.isSteep), [false, true, true]);

  const roof: so.SmartOrderInput = {
    squares: 28, pitch: 6, ridgeLf: 42, hipLf: 0, rakesLf: 96, eavesLf: 124, valleysLf: 24, stepFlashingLf: 16,
    pipeBoots: 3, ventCount: 6, ventItemId: "box-vent", dripEdgeColor: "Charcoal", shingleId: "ridgeline-arch", shingleColor: "Onyx",
    redeckSheets: 0, delivery: true, taxPct: 7.5,
  };
  const calc = so.buildSmartOrder(roof, priceList);
  const qty = (o: so.SmartOrder, key: so.SmartOrderLineKey) => o.lines.find((l) => l.key === key)?.qty;
  assert.equal(qty(calc, "shingles"), 93); // 28 x 1.10 = 30.8 sq x 3 = 92.4
  assert.equal(qty(calc, "starter"), 3); // 220 LF / 105
  assert.equal(qty(calc, "ridge-cap"), 2); // 42 LF / 25
  assert.equal(qty(calc, "ice-water"), 5); // (124 x 2 + 24) / 66 = 4.12
  assert.equal(qty(calc, "underlayment"), 3); // 28 sq / 10
  assert.equal(qty(calc, "drip-edge"), 22); // 220 LF / 10
  assert.equal(qty(calc, "step-flashing"), 1);
  assert.equal(qty(calc, "coil-nails"), 2); // 28 sq / 16
  assert.equal(qty(calc, "pipe-boots"), 3);
  assert.equal(qty(calc, "vents"), 6);
  assert.equal(qty(calc, "redeck"), undefined);
  assert.equal(calc.lines.find((l) => l.key === "underlayment")?.itemId, "synthetic-underlay");
  assert.equal(calc.steep, false);
  // Totals are integer cents: materials, tax on materials, flat delivery.
  const materials = calc.lines.reduce((n, l) => n + l.qty * l.unitCents, 0);
  assert.equal(calc.totals.materialsCents, materials);
  assert.equal(calc.totals.taxCents, Math.round(materials * 0.075));
  assert.equal(calc.totals.deliveryCents, so.SMART_ORDER_RULES.deliveryFeeCents);
  assert.equal(calc.totals.totalCents, materials + calc.totals.taxCents + calc.totals.deliveryCents);
  assert.ok(Object.values(calc.totals).every(Number.isInteger));
  assert.deepEqual(so.orderTotals([{ qty: 3, unitCents: 3333 }], 750, 0), { materialsCents: 9999, taxCents: 750, deliveryCents: 0, totalCents: 10749 });
  // Pitch 8/12 switches the underlayment, raises the waste band and nothing else moves.
  const steep = so.buildSmartOrder({ ...roof, pitch: 8 }, priceList);
  const steepUnderlay = steep.lines.find((l) => l.key === "underlayment");
  assert.equal(steepUnderlay?.itemId, "high-pitch-underlay");
  assert.equal(steepUnderlay?.flag, "Auto-switched: steep pitch");
  assert.equal(qty(steep, "shingles"), 95); // 28 x 1.12 = 31.36 sq x 3 = 94.08
  assert.equal(qty(steep, "drip-edge"), 22);
  // Will call has no delivery fee; an override is marked and can be undone; bad input never produces NaN.
  assert.equal(so.buildSmartOrder({ ...roof, delivery: false }, priceList).totals.deliveryCents, 0);
  const edited = so.buildSmartOrder(roof, priceList, { "coil-nails": 5, starter: 3 });
  assert.equal(qty(edited, "coil-nails"), 5);
  assert.deepEqual(edited.lines.filter((l) => l.edited).map((l) => l.key), ["coil-nails"]);
  assert.equal(edited.totals.materialsCents - calc.totals.materialsCents, 3 * 4600);
  const junk = so.buildSmartOrder({ ...roof, squares: Number.NaN, eavesLf: -40, rakesLf: Number.POSITIVE_INFINITY, pitch: 99, taxPct: -3 }, priceList, { vents: -2 });
  assert.ok(junk.lines.every((l) => Number.isInteger(l.qty) && l.qty >= 0 && Number.isInteger(l.amountCents)));
  assert.ok(Object.values(junk.totals).every((n) => Number.isInteger(n) && n >= 0));
  assert.equal(so.buildSmartOrder({ ...roof, squares: 0, ridgeLf: 0, rakesLf: 0, eavesLf: 0, valleysLf: 0, stepFlashingLf: 0, pipeBoots: 0, ventCount: 0 }, priceList).totals.totalCents, 0);

  // ---- Measurements and material orders in the database.
  assert.equal(jobMeasurements.length, jobs.filter((j) => j.type === "replace").length);
  assert.deepEqual(q.getJobMeasurements(db, jobMeasurements[0].jobId), jobMeasurements[0]);
  assert.equal(q.getJobMeasurements(db, jobs.find((j) => j.type === "repair")!.id), undefined);
  const orders = q.getMaterialOrders(db);
  assert.equal(orders.length, materialOrders.length);
  assert.deepEqual(new Set(orders.map((o) => o.status)), new Set(["draft", "ordered", "delivered"]));
  // An order that is still Ordered is on its way: its date is after the demo date. A delivered one is not.
  assert.ok(materialOrders.filter((o) => o.status === "ordered").every((o) => o.deliveryDate > DEMO_TODAY));
  assert.ok(materialOrders.filter((o) => o.status === "delivered").every((o) => o.deliveryDate <= DEMO_TODAY));
  assert.ok(!contractors.some((c) => c.phone === SUPPLIER.phone || c.phone === COMPANY.phone), "the supplier, the company and each contractor have their own phone number");
  for (const seed of materialOrders) {
    const row = q.getMaterialOrder(db, seed.id);
    assert.ok(row?.seeded);
    assert.deepEqual(row.lines, seed.lines);
    assert.deepEqual(
      { materialsCents: row.materialsCents, taxCents: row.taxCents, deliveryCents: row.deliveryCents, totalCents: row.totalCents },
      so.orderTotals(seed.lines, seed.taxBp, seed.deliveryFeeCents),
    );
    assert.equal(q.getMaterialOrders(db, { jobId: seed.jobId }).length, 1);
  }
  // Save: one draft order with a new id, its lines, the same totals as the form, linked to the job.
  const orderJob = jobs.find((j) => j.type === "replace" && !materialOrders.some((o) => o.jobId === j.id))!;
  const draft: q.MaterialOrderDraft = {
    jobId: orderJob.id, customer: orderJob.customer, address: ` ${orderJob.address}, ${orderJob.town}, CO `, delivery: true, deliveryDate: DEMO_TODAY,
    instructions: "", crewNotes: "", notes: "Check save", squares: roof.squares, pitch: roof.pitch, wastePct: edited.wastePct,
    ridgeLf: roof.ridgeLf, hipLf: roof.hipLf, rakesLf: roof.rakesLf, eavesLf: roof.eavesLf, valleysLf: roof.valleysLf, stepFlashingLf: roof.stepFlashingLf,
    taxBp: edited.taxBp, deliveryFeeCents: edited.deliveryFeeCents, lines: so.toOrderLines(edited.lines),
  };
  const savedId = q.saveMaterialOrder(db, draft);
  assert.equal(savedId, String(7001 + materialOrders.length));
  const saved = q.getMaterialOrder(db, savedId)!;
  assert.equal(saved.status, "draft");
  assert.equal(saved.seeded, false);
  assert.equal(saved.number, `MO-${savedId}`);
  assert.equal(saved.jobNumber, orderJob.number);
  assert.equal(saved.address, `${orderJob.address}, ${orderJob.town}, CO`);
  assert.equal(saved.lines.length, edited.lines.length);
  assert.equal(saved.totalCents, edited.totals.totalCents);
  assert.equal(saved.lines.filter((l) => l.edited).length, 1);
  assert.equal(q.getMaterialOrders(db)[0].id, savedId);
  assert.equal(q.getMaterialOrders(db, { jobId: orderJob.id }).length, 1);
  assert.equal(q.saveMaterialOrder(db, { ...draft, jobId: null }), String(7002 + materialOrders.length));
  // A failed save leaves nothing behind.
  assert.throws(() => q.saveMaterialOrder(db, { ...draft, lines: [] }));
  assert.throws(() => q.saveMaterialOrder(db, { ...draft, jobId: "no-such-job" }));
  assert.throws(() => q.saveMaterialOrder(db, { ...draft, lines: [{ ...draft.lines[0], itemId: "no-such-item" }] }));
  assert.equal(q.getMaterialOrders(db).length, materialOrders.length + 2);
  assert.throws(() => db.run("UPDATE material_orders SET delivery = 0 WHERE id = $id", { $id: savedId }), "will call cannot carry a delivery fee");

  // ---- Inventory: summary, stock value, reorder list.
  const stock = q.getInventory(db);
  const onHandOf = (itemId: string) => q.getInventory(db).find((r) => r.itemId === itemId)?.onHand as number;
  const summary = q.getInventorySummary(db);
  assert.equal(summary.items, stock.length);
  assert.equal(summary.low, stock.filter((r) => r.onHand <= r.reorderPoint).length);
  assert.equal(summary.valueCents, stock.reduce((n, r) => n + r.onHand * (r.unitCostCents ?? 0), 0));
  assert.equal(summary.unpriced, stock.filter((r) => r.unitCostCents === null).length);
  assert.ok(summary.unpriced >= 1 && summary.low >= 1);
  const byCategory = q.getStockValueByCategory(db);
  assert.equal(byCategory.reduce((n, c) => n + c.valueCents, 0), summary.valueCents);
  assert.equal(byCategory.reduce((n, c) => n + c.items, 0), summary.items);
  assert.equal(byCategory.reduce((n, c) => n + c.unpriced, 0), summary.unpriced);
  // Low-stock query: at or below the reorder point, never the do-not-reorder items; the suggestion restocks to twice the point.
  const reorder = q.getReorderList(db);
  assert.deepEqual(reorder.map((r) => r.itemId), stock.filter((r) => r.low && !r.doNotReorder).map((r) => r.itemId));
  assert.ok(stock.some((r) => r.low && r.doNotReorder), "seed has a low do-not-reorder item to exclude");
  assert.ok(reorder.every((r) => r.onHand <= r.reorderPoint && r.suggestedQty === Math.max(1, r.reorderPoint * 2 - r.onHand)));
  assert.ok(reorder.some((r) => r.unitCostCents === null && r.lineCents === null), "an unpriced item on the sheet has no line cost");
  assert.ok(reorder.filter((r) => r.unitCostCents !== null).every((r) => r.lineCents === r.suggestedQty * (r.unitCostCents as number)));

  // Moves: a pull takes stock out and appears on the job; a return puts it back; stock cannot go negative.
  const pullJob = jobs.find((j) => j.id === "1050") ?? jobs[0];
  const coilBefore = onHandOf("coil-nails");
  const sealantBefore = onHandOf("sealant");
  const movesBefore = q.getInventoryMoves(db).length;
  const pullId = q.logInventoryMove(db, { type: "pull", jobId: pullJob.id, lines: [{ itemId: "coil-nails", qty: 2 }, { itemId: "sealant", qty: 1 }, { itemId: "coil-nails", qty: 1 }] });
  assert.equal(pullId, String(8001 + inventoryMoves.length));
  assert.equal(onHandOf("coil-nails"), coilBefore - 3); // duplicate lines are added together
  assert.equal(onHandOf("sealant"), sealantBefore - 1);
  const pull = q.getInventoryMoves(db, { jobId: pullJob.id })[0];
  assert.deepEqual([pull.type, pull.movedOn, pull.jobNumber, pull.lines.length], ["pull", DEMO_TODAY, pullJob.number, 2]);
  assert.equal(q.getInventoryMoves(db)[0].id, pullId);
  assert.equal(q.getInventoryMoves(db, { itemId: "sealant", limit: 3 }).length, 3);
  assert.throws(() => q.logInventoryMove(db, { type: "pull", jobId: pullJob.id, lines: [{ itemId: "sealant", qty: 1 }, { itemId: "coil-nails", qty: coilBefore }] }), /Only/);
  assert.equal(q.getInventoryMoves(db).length, movesBefore + 1); // the rejected pull left nothing behind
  assert.equal(onHandOf("sealant"), sealantBefore - 1);
  assert.throws(() => q.logInventoryMove(db, { type: "pull", jobId: pullJob.id, lines: [] }));
  assert.throws(() => q.logInventoryMove(db, { type: "pull", jobId: pullJob.id, lines: [{ itemId: "sealant", qty: 1.5 }] }));
  assert.throws(() => q.logInventoryMove(db, { type: "pull", jobId: "no-such-job", lines: [{ itemId: "sealant", qty: 1 }] }));
  assert.throws(() => q.logInventoryMove(db, { type: "return", jobId: pullJob.id, lines: [{ itemId: "turbine-vent", qty: 1 }] }), "special-order items are not stocked");
  // A job can return only what it has pulled and not yet returned; a rejected return writes nothing.
  assert.deepEqual(new Map(q.getJobNetPulled(db, pullJob.id).map((r) => [r.itemId, r.qty])), new Map([["coil-nails", 3], ["sealant", 1]]));
  assert.throws(() => q.logInventoryMove(db, { type: "return", jobId: pullJob.id, lines: [{ itemId: "sealant", qty: 1 }, { itemId: "coil-nails", qty: 4 }] }), /Only 3 of .* left to return/);
  assert.throws(() => q.logInventoryMove(db, { type: "return", jobId: pullJob.id, lines: [{ itemId: "drip-edge", qty: 1 }] }), /has not been pulled to this job/);
  assert.equal(onHandOf("sealant"), sealantBefore - 1);
  q.logInventoryMove(db, { type: "return", jobId: pullJob.id, lines: [{ itemId: "coil-nails", qty: 2 }] });
  assert.equal(onHandOf("coil-nails"), coilBefore - 1);
  assert.equal(q.getInventoryMoves(db, { jobId: pullJob.id }).length, 2);
  assert.deepEqual(q.getJobNetPulled(db, pullJob.id).find((r) => r.itemId === "coil-nails"), { itemId: "coil-nails", qty: 1 });
  assert.throws(() => q.logInventoryMove(db, { type: "return", jobId: pullJob.id, lines: [{ itemId: "coil-nails", qty: 2 }] }), /Only 1 of/);
  // No job, seeded or in this run, has returned more of an item than it pulled.
  assert.deepEqual(
    q.all(db, `SELECT m.job_id AS jobId, l.item_id AS itemId FROM inventory_move_lines l JOIN inventory_moves m ON m.id = l.move_id
      WHERE m.type IN ('pull', 'return') GROUP BY m.job_id, l.item_id HAVING SUM(CASE m.type WHEN 'pull' THEN l.qty ELSE -l.qty END) < 0`),
    [],
  );

  // Count: counted minus on hand is the difference, saved as an adjustment, and the count date moves up.
  const cap = onHandOf("cap-nails");
  const count = q.recordCount(db, { itemId: "cap-nails", counted: cap + 5 });
  assert.equal(count.difference, 5);
  assert.equal(onHandOf("cap-nails"), cap + 5);
  const adj = q.getInventoryMoves(db, { itemId: "cap-nails", limit: 1 })[0];
  assert.deepEqual([adj.type, adj.jobId, adj.lines[0].qty, adj.lines[0].countedQty], ["adjustment", null, 5, cap + 5]);
  assert.equal(q.getInventory(db).find((r) => r.itemId === "cap-nails")?.lastCounted, DEMO_TODAY);
  assert.equal(q.recordCount(db, { itemId: "cap-nails", counted: cap - 1 }).difference, -6);
  assert.equal(onHandOf("cap-nails"), cap - 1);
  assert.throws(() => q.recordCount(db, { itemId: "cap-nails", counted: cap - 1 }), /nothing to adjust/);
  assert.throws(() => q.recordCount(db, { itemId: "cap-nails", counted: -1 }));
  assert.throws(() => q.recordCount(db, { itemId: "cap-nails", counted: 2.5 }));

  // Receive: marks the order delivered, raises stock for stocked lines only, skips special-order lines, and cannot run twice.
  const draftOrder = q.getMaterialOrder(db, "7004")!;
  assert.ok(draftOrder.lines.some((l) => l.itemId === "turbine-vent") && draftOrder.lines.some((l) => l.itemId === "aurelia-designer"));
  const stockBefore = new Map(stock.map((r) => [r.itemId, onHandOf(r.itemId)]));
  const got = q.receiveMaterialOrder(db, "7004");
  assert.equal(got.alreadyReceived, false);
  assert.deepEqual(got.skipped.map((l) => l.qty).sort((a, b) => a - b), [7, 150]);
  assert.equal(got.received.length, draftOrder.lines.length - 2);
  for (const r of got.received) assert.equal(onHandOf(r.itemId), (stockBefore.get(r.itemId) as number) + r.qty);
  assert.equal(q.getMaterialOrder(db, "7004")?.status, "delivered");
  const receipt = q.getInventoryMoves(db, { orderId: "7004" });
  assert.equal(receipt.length, 1);
  assert.deepEqual([receipt[0].type, receipt[0].orderNumber, receipt[0].lines.length], ["receive", "MO-7004", got.received.length]);
  const afterReceive = q.getInventory(db).map((r) => r.onHand);
  const again = q.receiveMaterialOrder(db, "7004");
  assert.deepEqual([again.alreadyReceived, again.moveId, again.received.length], [true, null, 0]);
  assert.deepEqual(q.getInventory(db).map((r) => r.onHand), afterReceive);
  assert.equal(q.getInventoryMoves(db, { orderId: "7004" }).length, 1);
  assert.equal(q.receiveMaterialOrder(db, "7001").alreadyReceived, true); // seeded delivered order, already in stock
  assert.equal(q.getInventoryMoves(db, { orderId: "7001" }).length, 1);
  assert.throws(() => q.receiveMaterialOrder(db, "no-such-order"));
  // A second receive for one order is also refused by the database itself.
  assert.throws(() => db.run("INSERT INTO inventory_moves (id, type, moved_on, order_id) VALUES ('9998', 'receive', $d, '7004')", { $d: DEMO_TODAY }));
  assert.throws(() => db.run("INSERT INTO inventory_moves (id, type, moved_on) VALUES ('9999', 'pull', $d)", { $d: DEMO_TODAY }), "a pull needs a job");
  // An order saved in the session can be received too.
  const sessionReceive = q.receiveMaterialOrder(db, savedId);
  assert.equal(q.getMaterialOrder(db, savedId)?.status, "delivered");
  assert.ok(sessionReceive.received.length > 0 && sessionReceive.moveId !== null);
  // On hand is still opening plus moves for every item after all of that.
  assert.deepEqual(
    q.all(db, `SELECT i.item_id AS itemId FROM inventory i WHERE i.on_hand <> i.opening_on_hand + COALESCE((
      SELECT SUM(CASE m.type WHEN 'pull' THEN -l.qty ELSE l.qty END) FROM inventory_move_lines l JOIN inventory_moves m ON m.id = l.move_id WHERE l.item_id = i.item_id), 0)`),
    [],
  );

  // ---- Production summary: periods, drill-down filters and totals agree.
  const soldOn = (j: (typeof jobs)[number]) => j.stageDates.sold as string;
  for (const period of ["ytd", "q1", "q2", "q3", "q4", "2026-07"]) {
    const { from, to } = periodRange(period);
    const rows = q.getProductionSummary(db, from, to);
    assert.equal(rows.length, pms.length);
    const builtJobs = jobs.filter((j) => j.stageDates.built && j.stageDates.built >= from && j.stageDates.built <= to);
    assert.equal(rows.reduce((a, r) => a + r.sold, 0), jobs.filter((j) => soldOn(j) >= from && soldOn(j) <= to).length);
    assert.equal(rows.reduce((a, r) => a + r.built, 0), builtJobs.length);
    assert.equal(rows.reduce((a, r) => a + r.revenueBuiltCents, 0), builtJobs.reduce((a, j) => a + j.contractCents, 0));
    assert.ok(rows.every((r) => r.builtReplace + r.builtRepair === r.built));
    // Each tile and table cell links to a job list of exactly that size.
    assert.equal(q.getJobs(db, { sold: period }).length, rows.reduce((a, r) => a + r.sold, 0));
    assert.equal(q.getJobs(db, { built: period }).length, builtJobs.length);
    assert.equal(q.getJobs(db, { built: period, type: "repair" }).length, rows.reduce((a, r) => a + r.builtRepair, 0));
    for (const r of rows) assert.equal(q.getJobs(db, { built: period, pm: r.pmId }).length, r.built);
    for (const b of q.getBuiltByShingle(db, from, to)) assert.equal(q.getJobs(db, { built: period, shingle: b.id }).length, b.count);
    for (const b of q.getBuiltByMunicipality(db, from, to)) assert.equal(q.getJobs(db, { built: period, muni: b.id }).length, b.count);
    assert.equal(q.getBuiltByShingle(db, from, to).reduce((a, b) => a + b.count, 0), builtJobs.length);
  }
  // The printed range uses real month ends and stops at the demo date; the query range keeps day 31.
  assert.deepEqual(periodDisplayRange("2026-06"), { from: "2026-06-01", to: "2026-06-30" });
  assert.deepEqual(periodDisplayRange("2026-02"), { from: "2026-02-01", to: "2026-02-28" });
  assert.deepEqual(periodDisplayRange("q2"), { from: "2026-04-01", to: "2026-06-30" });
  assert.deepEqual(periodDisplayRange("q3"), { from: "2026-07-01", to: "2026-09-30" });
  assert.deepEqual(periodDisplayRange("q4"), { from: "2026-10-01", to: DEMO_TODAY });
  assert.deepEqual(periodDisplayRange("ytd"), { from: "2026-01-01", to: DEMO_TODAY });
  assert.equal(periodRange("q2").to, "2026-06-31");
  const byMonth = q.getSoldBuiltByMonth(db);
  assert.equal(byMonth.reduce((a, m) => a + m.sold, 0), jobs.length);
  assert.equal(byMonth.reduce((a, m) => a + m.built, 0), jobs.filter((j) => j.stageDates.built).length);
  assert.equal(q.getJobs(db, { sold: "not-a-period" }).length, jobs.length);

  console.log(`db:check passed (${after.count} invoices, ${after.dueCount} due, ${stats.roofs} jobs)`);
  db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
