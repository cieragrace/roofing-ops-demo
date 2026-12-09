"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ApInvoiceTable } from "@/components/ap/ApInvoiceTable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { StatTile } from "@/components/ui/StatTile";
import { cn } from "@/lib/cn";
import { addDays, formatDate, formatDateShort, formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getApAging, getInvoices, getPayrollDue, type InvoiceRow } from "@/lib/db/queries";
import { AGING_BUCKETS, AGING_LABELS, agingBucket, type AgingBucket } from "@/lib/selectors";
import { useDemoStore } from "@/store/demo-store";

/** Pay weeks run Monday to Sunday. The demo's fixed "this week" contains the demo date. */
const DEMO_WEEK = "2026-11-16";
const WEEKS = [-3, -2, -1, 0, 1, 2, 3].map((k) => addDays(DEMO_WEEK, k * 7));

type View = "ap" | "payroll";
type Show = "all" | "week" | "carried";

function isBucket(v: string | null): v is AgingBucket {
  return !!v && (AGING_BUCKETS as readonly string[]).includes(v);
}

function groupByContractor(rows: InvoiceRow[]) {
  const map = new Map<string, { id: string; name: string; rows: InvoiceRow[] }>();
  for (const r of rows) {
    const g = map.get(r.contractorId) ?? { id: r.contractorId, name: r.contractorName, rows: [] };
    g.rows.push(r);
    map.set(r.contractorId, g);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function ApReports() {
  const params = useSearchParams();
  const router = useRouter();
  const view: View = params.get("view") === "payroll" ? "payroll" : "ap";
  const bucketParam = params.get("bucket");
  const bucket = isBucket(bucketParam) ? bucketParam : null;
  const weekParam = params.get("week");
  const weekStart = weekParam && WEEKS.includes(weekParam) ? weekParam : DEMO_WEEK;
  const weekEnd = addDays(weekStart, 6);
  const showParam = params.get("show");
  const show: Show = showParam === "week" || showParam === "carried" ? showParam : "all";

  const open = useQuery((db) => getInvoices(db, { status: "due" }), []);
  const aging = useQuery((db) => getApAging(db), []);
  const payroll = useQuery((db) => getPayrollDue(db, weekStart, weekEnd), [weekStart, weekEnd]);
  const { markInvoicePaid } = useDemoStore();
  const [target, setTarget] = useState<InvoiceRow | null>(null);

  const go = (next: Record<string, string | null>) => {
    const q = new URLSearchParams();
    const merged: Record<string, string | null> = { view: view === "payroll" ? "payroll" : null, bucket, week: weekParam, show: showParam, ...next };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    const s = q.toString();
    router.replace(s ? `/ap/?${s}` : "/ap/", { scroll: false });
  };
  const href = (next: Record<string, string | null>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    const s = q.toString();
    return s ? `/ap/?${s}#report` : "/ap/#report";
  };

  const bucketTotals = useMemo(() => {
    const t: Record<AgingBucket, { count: number; cents: number }> = {
      current: { count: 0, cents: 0 }, "1-30": { count: 0, cents: 0 }, "31-60": { count: 0, cents: 0 }, "61+": { count: 0, cents: 0 },
    };
    for (const a of aging) {
      t[a.bucket].count += a.count;
      t[a.bucket].cents += a.cents;
    }
    return t;
  }, [aging]);
  const totalOpen = open.reduce((n, i) => n + i.totalCents, 0);

  const apRows = open.filter((i) => !bucket || agingBucket(i) === bucket);
  const payrollRows = open.filter((i) => {
    if (i.dueDate > weekEnd) return false;
    const carried = i.dueDate < weekStart;
    return show === "all" || (show === "carried" ? carried : !carried);
  });
  const weekTotal = payroll.reduce((n, r) => n + r.weekCents, 0);
  const carriedTotal = payroll.reduce((n, r) => n + r.carriedCents, 0);
  const rows = view === "ap" ? apRows : payrollRows;
  const groups = groupByContractor(rows);
  const weekIdx = WEEKS.indexOf(weekStart);

  return (
    <div className="space-y-6">
      {view === "ap" ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          <StatTile label="Open AP" value={formatMoney(totalOpen, { cents: false })} hint={`${open.length} invoices`} href={href({})} className="col-span-2 lg:col-span-1" />
          {AGING_BUCKETS.map((b) => (
            <StatTile
              key={b}
              label={AGING_LABELS[b]}
              value={formatMoney(bucketTotals[b].cents, { cents: false })}
              hint={`${bucketTotals[b].count} ${bucketTotals[b].count === 1 ? "invoice" : "invoices"}`}
              href={href({ bucket: b })}
              className={cn(bucket === b && "border-wine")}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatTile label="Payable by week end" value={formatMoney(weekTotal + carriedTotal, { cents: false })} hint={`${payroll.length} contractors`} href={href({ view: "payroll", week: weekStart })} className="col-span-2 lg:col-span-1" />
          <StatTile label="Due this week" value={formatMoney(weekTotal, { cents: false })} hint={`${payroll.reduce((n, r) => n + r.weekCount, 0)} invoices`} href={href({ view: "payroll", week: weekStart, show: "week" })} className={cn(show === "week" && "border-wine")} />
          <StatTile label="Carried over" value={formatMoney(carriedTotal, { cents: false })} hint={`${payroll.reduce((n, r) => n + r.carriedCount, 0)} past due`} href={href({ view: "payroll", week: weekStart, show: "carried" })} className={cn(show === "carried" && "border-wine")} />
          <StatTile label="Pay week" value={formatDateShort(weekStart)} hint={`to ${formatDate(weekEnd)}`} href={href({ view: "payroll", week: weekStart })} />
        </div>
      )}

      <div id="report" className="scroll-mt-20">
        {/* Two views of one page, switched by URL: links with aria-current, not ARIA tabs. */}
        <nav aria-label="Report" className="mb-4 flex gap-6 border-b border-blush-deep">
          {([["ap", "AP report"], ["payroll", "Payroll due"]] as const).map(([v, label]) => (
            <Link
              key={v}
              aria-current={view === v ? "page" : undefined}
              href={v === "ap" ? "/ap/#report" : "/ap/?view=payroll#report"}
              className={cn("-mb-px min-h-11 border-b-2 px-1 py-2.5 text-sm font-medium", view === v ? "border-wine text-wine" : "border-transparent text-ink-soft hover:text-wine")}
            >
              {label}
            </Link>
          ))}
        </nav>

        {view === "ap" && (
          <Card title="Aging by contractor" padding="none" className="mb-6">
            <AgingMatrix aging={aging} />
          </Card>
        )}

        {view === "payroll" && (
          <div className="no-print mb-4 flex items-center gap-2 sm:gap-3">
            <Button variant="secondary" className="shrink-0 px-3" disabled={weekIdx <= 0} onClick={() => go({ week: WEEKS[weekIdx - 1] })} aria-label="Previous pay week">
              <span aria-hidden="true">←</span>
              <span className="hidden sm:inline">Previous</span>
            </Button>
            <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink-soft sm:flex-none">
              <span className="sr-only whitespace-nowrap sm:not-sr-only">Pay week</span>
              <select className="min-h-11 w-full min-w-0 rounded-lg border border-blush-deep bg-cream px-2 text-sm text-ink" value={weekStart} onChange={(e) => go({ week: e.target.value })}>
                {WEEKS.map((w) => (
                  <option key={w} value={w}>{formatDateShort(w)} to {formatDateShort(addDays(w, 6))}{w === DEMO_WEEK ? " (this week)" : ""}</option>
                ))}
              </select>
            </label>
            <Button variant="secondary" className="shrink-0 px-3" disabled={weekIdx >= WEEKS.length - 1} onClick={() => go({ week: WEEKS[weekIdx + 1] })} aria-label="Next pay week">
              <span className="hidden sm:inline">Next</span>
              <span aria-hidden="true">→</span>
            </Button>
          </div>
        )}

        {(bucket || show !== "all") && (
          <p className="mb-4 text-sm text-ink-soft">
            Showing {view === "ap" ? AGING_LABELS[bucket!] : show === "week" ? "due this week" : "carried over"} only.{" "}
            <button type="button" className="font-medium text-wine hover:underline" onClick={() => go({ bucket: null, show: null })}>
              Show all
            </button>
          </p>
        )}

        {view === "payroll" && (
          <Card title="By contractor" padding="none" className="mb-6">
            <PayrollSummary rows={payroll} />
          </Card>
        )}

        {groups.length === 0 ? (
          <Card><p className="text-center text-sm text-ink-soft">Nothing open here. Every invoice in this view is paid.</p></Card>
        ) : (
          <div className="space-y-6">
            {groups.map((g) => (
              <Card
                key={g.id}
                padding="none"
                title={g.name}
                action={
                  <Link href={`/contractors/${g.id}/`} className="text-sm font-medium text-wine hover:underline">
                    {g.rows.length} open, {formatMoney(g.rows.reduce((n, r) => n + r.totalCents, 0))}
                  </Link>
                }
              >
                <ApInvoiceTable rows={g.rows} caption={`Open invoices for ${g.name}`} onMarkPaid={setTarget} />
              </Card>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!target}
        title={target ? `Mark ${target.number} as paid?` : "Mark paid"}
        confirmLabel="Mark Paid"
        onCancel={() => setTarget(null)}
        onConfirm={() => {
          if (target) markInvoicePaid(target.id);
          setTarget(null);
        }}
      >
        {target && `${formatMoney(target.totalCents)} to ${target.contractorName}. Every total on this page updates.`}
      </ConfirmDialog>
    </div>
  );
}

/** First column of the two summary tables: it stays put while the amounts scroll sideways on a phone. */
const STICKY = "sticky left-0 max-w-[9.5rem] bg-cream px-4 sm:max-w-none sm:px-6";

function AgingMatrix({ aging }: { aging: ReturnType<typeof getApAging> }) {
  const names = [...new Map(aging.map((a) => [a.contractorId, a.contractorName]))];
  const cell = (id: string, b: AgingBucket) => aging.find((a) => a.contractorId === id && a.bucket === b)?.cents ?? 0;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Aging by contractor, scrolls sideways on small screens">
      <table className="w-full min-w-[34rem] border-collapse text-sm">
        <caption className="sr-only">Open AP by contractor and aging bucket</caption>
        <thead>
          <tr className="border-b border-blush-deep text-left text-[0.68rem] uppercase tracking-[0.14em] text-ink-soft">
            <th scope="col" className={cn(STICKY, "py-2.5 font-medium")}>Contractor</th>
            {AGING_BUCKETS.map((b) => (
              <th key={b} scope="col" className="whitespace-nowrap px-3 py-2.5 text-right font-medium">{AGING_LABELS[b]}</th>
            ))}
            <th scope="col" className="px-4 py-2.5 text-right font-medium sm:px-6">Total</th>
          </tr>
        </thead>
        <tbody>
          {names.map(([id, name]) => {
            const total = AGING_BUCKETS.reduce((n, b) => n + cell(id, b), 0);
            return (
              <tr key={id} className="border-b border-blush-deep/70 last:border-b-0">
                <th scope="row" className={cn(STICKY, "py-2.5 text-left font-medium")}><Link href={`/contractors/${id}/`} className="text-wine hover:underline">{name}</Link></th>
                {AGING_BUCKETS.map((b) => (
                  <td key={b} className="tabular px-3 py-2.5 text-right">{cell(id, b) ? formatMoney(cell(id, b)) : "—"}</td>
                ))}
                <td className="tabular px-4 py-2.5 text-right font-semibold sm:px-6">{formatMoney(total)}</td>
              </tr>
            );
          })}
          {names.length === 0 && (
            <tr><td colSpan={6} className="px-6 py-6 text-center text-ink-soft">No open invoices.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function PayrollSummary({ rows }: { rows: ReturnType<typeof getPayrollDue> }) {
  if (!rows.length) return <p className="px-4 py-6 text-center text-sm text-ink-soft sm:px-6">Nobody is owed for this pay week.</p>;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Payroll due by contractor, scrolls sideways on small screens">
      <table className="w-full min-w-[30rem] border-collapse text-sm">
        <caption className="sr-only">Payroll due by contractor</caption>
        <thead>
          <tr className="border-b border-blush-deep text-left text-[0.68rem] uppercase tracking-[0.14em] text-ink-soft">
            <th scope="col" className={cn(STICKY, "py-2.5 font-medium")}>Contractor</th>
            <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-right font-medium">Due this week</th>
            <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-right font-medium">Carried over</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium sm:px-6">Pay</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.contractorId} className="border-b border-blush-deep/70">
              <th scope="row" className={cn(STICKY, "py-2.5 text-left font-medium")}>
                <Link href={`/contractors/${r.contractorId}/`} className="text-wine hover:underline">{r.contractorName}</Link>
                <span className="block text-xs font-normal text-ink-soft">{r.trade}</span>
              </th>
              <td className="tabular px-3 py-2.5 text-right">{formatMoney(r.weekCents)}</td>
              <td className="tabular px-3 py-2.5 text-right">{formatMoney(r.carriedCents)}</td>
              <td className="tabular px-4 py-2.5 text-right font-semibold sm:px-6">{formatMoney(r.weekCents + r.carriedCents)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-blush-deep font-semibold">
            <td className={cn(STICKY, "py-3")}>Total</td>
            <td className="tabular px-3 py-3 text-right">{formatMoney(rows.reduce((n, r) => n + r.weekCents, 0))}</td>
            <td className="tabular px-3 py-3 text-right">{formatMoney(rows.reduce((n, r) => n + r.carriedCents, 0))}</td>
            <td className="tabular px-4 py-3 text-right sm:px-6">{formatMoney(rows.reduce((n, r) => n + r.weekCents + r.carriedCents, 0))}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
