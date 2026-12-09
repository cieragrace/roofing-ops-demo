// Pure row-level helpers: link builders, guards and per-row derived values.
// Lists and aggregates come from SQL (src/lib/db/queries.ts), not from here.

import { DEMO_TODAY, STAGES, type ISODate, type Job, type JobType, type License, type Stage } from "@/data/types";
import type { JobFilter } from "@/lib/db/queries";
import { daysBetween } from "./format";

/* ---------- Jobs ---------- */

/** Link to the job list with filters, e.g. jobsHref({ pm: "priya-raman", type: "repair" }). */
export function jobsHref(filter: JobFilter = {}): string {
  const q = new URLSearchParams();
  if (filter.pm) q.set("pm", filter.pm);
  if (filter.type) q.set("type", filter.type);
  if (filter.stage) q.set("stage", filter.stage);
  if (filter.muni) q.set("muni", filter.muni);
  if (filter.month) q.set("month", filter.month);
  if (filter.sold) q.set("sold", filter.sold);
  if (filter.built) q.set("built", filter.built);
  if (filter.shingle) q.set("shingle", filter.shingle);
  const s = q.toString();
  return s ? `/jobs/?${s}` : "/jobs/";
}

export function isJobType(v: string | null | undefined): v is JobType {
  return v === "replace" || v === "repair";
}

export function isStage(v: string | null | undefined): v is Stage {
  return !!v && (STAGES as readonly string[]).includes(v);
}

/** "2026-07" style month key. */
export function isMonthKey(v: string | null | undefined): v is string {
  return !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
}

/** Days a job spent (or has spent so far) in a stage. Null if never reached, or for "closed". */
export function daysInStage(job: Pick<Job, "stageDates">, stage: Stage, today: ISODate = DEMO_TODAY): number | null {
  const entered = job.stageDates[stage];
  const next = STAGES[STAGES.indexOf(stage) + 1];
  if (!entered || !next) return null;
  return daysBetween(entered, job.stageDates[next] ?? today);
}

/* ---------- Material orders ---------- */

/**
 * Link to a printed material order. Seeded orders have a page of their own in the
 * static export; orders saved in the session exist only in the browser, so they
 * open through the query-string route.
 */
export function orderHref(order: { id: string; seeded: boolean }): string {
  return order.seeded ? `/orders/${order.id}/` : `/orders/view/?id=${order.id}`;
}

/** Link to the production summary for a period ("ytd" is the default and stays out of the URL). */
export function productionHref(period?: string | null): string {
  return period && period !== "ytd" ? `/production/?period=${period}` : "/production/";
}

/* ---------- Invoices ---------- */

interface InvoiceLike {
  status: "paid" | "due";
  dueDate: ISODate;
}

/** Quantity times unit price, rounded to whole cents. Used for invoice lines and bid lines. */
export function lineTotalCents(line: { qty: number; unitCents: number }): number {
  return Math.round(line.qty * line.unitCents);
}

export function isOverdue(inv: InvoiceLike, today: ISODate = DEMO_TODAY): boolean {
  return inv.status === "due" && inv.dueDate < today;
}

export type InvoiceDisplayStatus = "paid" | "due" | "overdue";

/** Status to show in the UI (feeds `<StatusBadge status>`). */
export function invoiceDisplayStatus(inv: InvoiceLike, today: ISODate = DEMO_TODAY): InvoiceDisplayStatus {
  if (inv.status === "paid") return "paid";
  return isOverdue(inv, today) ? "overdue" : "due";
}

export const AGING_BUCKETS = ["current", "1-30", "31-60", "61+"] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];
export const AGING_LABELS: Record<AgingBucket, string> = {
  current: "Current",
  "1-30": "1 to 30 days",
  "31-60": "31 to 60 days",
  "61+": "Over 60 days",
};

/** Aging bucket for an open invoice, by days past due. */
export function agingBucket(inv: InvoiceLike, today: ISODate = DEMO_TODAY): AgingBucket {
  const late = daysBetween(inv.dueDate, today);
  if (late <= 0) return "current";
  if (late <= 30) return "1-30";
  if (late <= 60) return "31-60";
  return "61+";
}

/* ---------- Licensing ---------- */

export type LicenseStatus = "active" | "expiring" | "expired";
export const LICENSE_EXPIRING_WINDOW_DAYS = 60;

export function licenseStatus(license: Pick<License, "expiration">, today: ISODate = DEMO_TODAY): LicenseStatus {
  const left = daysBetween(today, license.expiration);
  if (left < 0) return "expired";
  return left <= LICENSE_EXPIRING_WINDOW_DAYS ? "expiring" : "active";
}

/* ---------- Contractor compliance documents ---------- */

/** "current" reads as "On file" in the UI. "missing" means a required type with no document. */
export type DocStatus = "current" | "expiring" | "expired" | "missing";
export const DOC_EXPIRING_WINDOW_DAYS = 30;

/** A document with no expiration (the W-9) is current for as long as it is on file. */
export function documentStatus(expiresOn: ISODate | null, today: ISODate = DEMO_TODAY): Exclude<DocStatus, "missing"> {
  if (!expiresOn) return "current";
  const left = daysBetween(today, expiresOn);
  if (left < 0) return "expired";
  return left <= DOC_EXPIRING_WINDOW_DAYS ? "expiring" : "current";
}
