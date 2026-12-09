// Smoke test for the query layer: opens public/demo.db with sql.js in Node and
// runs every read and write in src/lib/db/queries.ts.
//
//   npm run db:check

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import initSqlJs from "sql.js";
import { contractorDocuments, contractors, DEMO_TODAY, invoices, jobMeasurements, jobs, materialOrders, municipalities, permissions, pms, priceList, requiredDocuments, roles, users } from "../src/data";
import { periodRange } from "../src/lib/periods";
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
  assert.equal(q.getInventory(db).length, priceList.length);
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
