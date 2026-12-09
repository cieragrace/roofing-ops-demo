// Smoke test for the query layer: opens public/demo.db with sql.js in Node and
// runs every read and write in src/lib/db/queries.ts.
//
//   npm run db:check

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import initSqlJs from "sql.js";
import { contractorDocuments, contractors, requiredDocuments, invoices, jobs, municipalities, permissions, pms, priceList, roles, users } from "../src/data";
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

  console.log(`db:check passed (${after.count} invoices, ${after.dueCount} due, ${stats.roofs} jobs)`);
  db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
