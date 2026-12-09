"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ApInvoiceTable } from "@/components/ap/ApInvoiceTable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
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
            <button type="button" className="-my-2 inline-flex min-h-10 items-center px-1 font-medium text-wine hover:underline" onClick={() => go({ bucket: null, show: null })}>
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
                  <Link href={`/contractors/${g.id}/`} className="-my-2 inline-block py-2.5 text-sm font-medium text-wine hover:underline">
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

type AgingRow = { id: string; name: string; byBucket: Record<AgingBucket, number>; total: number };

const BUCKET_SHORT: Record<AgingBucket, string> = { current: "Current", "1-30": "1-30", "31-60": "31-60", "61+": "60+" };

function AgingMatrix({ aging }: { aging: ReturnType<typeof getApAging> }) {
  const rows: AgingRow[] = [...new Map(aging.map((a) => [a.contractorId, a.contractorName]))].map(([id, name]) => {
    const byBucket = Object.fromEntries(AGING_BUCKETS.map((b) => [b, aging.find((a) => a.contractorId === id && a.bucket === b)?.cents ?? 0])) as Record<AgingBucket, number>;
    return { id, name, byBucket, total: AGING_BUCKETS.reduce((n, b) => n + byBucket[b], 0) };
  });
  const columns: Column<AgingRow>[] = [
    { key: "name", header: "Contractor", primary: true, cell: (r) => <Link href={`/contractors/${r.id}/`} className="-my-3 inline-block py-3 text-wine hover:underline">{r.name}</Link> },
    ...AGING_BUCKETS.map((b): Column<AgingRow> => ({
      key: b,
      header: AGING_LABELS[b],
      align: "right",
      mobile: "hidden",
      cell: (r) => (r.byBucket[b] ? formatMoney(r.byBucket[b]) : "–"),
    })),
    // Phone card only: the buckets that hold money, in one muted line.
    {
      key: "mix",
      header: "Aging",
      mobile: "meta",
      className: "sm:hidden",
      cell: (r) => AGING_BUCKETS.filter((b) => r.byBucket[b]).map((b) => `${BUCKET_SHORT[b]} ${formatMoney(r.byBucket[b], { cents: false })}`).join(" · ") || "Nothing open",
    },
    { key: "total", header: "Total", align: "right", mobile: "aside", className: "tabular font-semibold", cell: (r) => formatMoney(r.total) },
  ];
  return <DataTable caption="Open AP by contractor and aging bucket" columns={columns} rows={rows} rowKey={(r) => r.id} empty="No open invoices." />;
}

function PayrollSummary({ rows }: { rows: ReturnType<typeof getPayrollDue> }) {
  type Row = (typeof rows)[number];
  const columns: Column<Row>[] = [
    {
      key: "name",
      header: "Contractor",
      primary: true,
      cell: (r) => (
        <>
          <Link href={`/contractors/${r.contractorId}/`} className="-my-3 inline-block py-3 text-wine hover:underline">{r.contractorName}</Link>
          <span className="block text-xs font-normal text-ink-soft">{r.trade}</span>
        </>
      ),
    },
    { key: "week", header: "Due this week", align: "right", mobile: "hidden", cell: (r) => formatMoney(r.weekCents) },
    { key: "carried", header: "Carried over", align: "right", mobile: "hidden", cell: (r) => formatMoney(r.carriedCents) },
    { key: "mix", header: "Breakdown", mobile: "meta", className: "sm:hidden", cell: (r) => `${formatMoney(r.weekCents, { cents: false })} this week · ${formatMoney(r.carriedCents, { cents: false })} carried` },
    { key: "pay", header: "Pay", align: "right", mobile: "trailing", className: "font-semibold", cell: (r) => formatMoney(r.weekCents + r.carriedCents) },
  ];
  return (
    <DataTable
      caption="Payroll due by contractor"
      columns={columns}
      rows={rows}
      rowKey={(r) => r.contractorId}
      empty="Nobody is owed for this pay week."
      footer={{
        name: "Total",
        week: formatMoney(rows.reduce((n, r) => n + r.weekCents, 0)),
        carried: formatMoney(rows.reduce((n, r) => n + r.carriedCents, 0)),
        pay: formatMoney(rows.reduce((n, r) => n + r.weekCents + r.carriedCents, 0)),
      }}
    />
  );
}
