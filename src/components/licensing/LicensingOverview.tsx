"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getMunicipalities, type MunicipalityRow } from "@/lib/db/queries";
import { daysBetween, formatDate, formatMoney } from "@/lib/format";
import { licenseStatus, type LicenseStatus as Status } from "@/lib/selectors";
import { DEMO_TODAY } from "@/data/types";
import { LICENSE_STATUS_LABELS, LicenseStatus } from "./LicenseStatus";

const STATUSES: Status[] = ["active", "expiring", "expired"];
const TILE_LABEL: Record<Status, string> = { active: "Active", expiring: "Expiring soon", expired: "Expired" };
const TILE_HINT: Record<Status, string> = {
  active: "More than 60 days left",
  expiring: "Within 60 days",
  expired: "Past the expiration date",
};

function isStatus(v: string | null): v is Status {
  return v === "active" || v === "expiring" || v === "expired";
}

function expiryHint(m: MunicipalityRow): string {
  const left = daysBetween(DEMO_TODAY, m.license.expiration);
  if (left < 0) return `${-left} days ago`;
  if (left === 0) return "today";
  return `in ${left} days`;
}

const licenseColumns: Column<MunicipalityRow & { status: Status }>[] = [
  { key: "muni", header: "Municipality", primary: true, cell: (m) => m.name },
  { key: "license", header: "License", mobile: "title", cell: (m) => m.license.name },
  { key: "number", header: "Number", mobile: "hidden", className: "whitespace-nowrap", cell: (m) => <span className="tabular">{m.license.number}</span> },
  {
    key: "expires",
    header: "Expires",
    cell: (m) => (
      <>
        {formatDate(m.license.expiration)} <span className="text-ink-soft">({expiryHint(m)})</span>
      </>
    ),
  },
  { key: "status", header: "Status", mobile: "trailing", cell: (m) => <LicenseStatus status={m.status} /> },
];

const yesNo = (required: boolean) => (required ? <span className="text-ink">Required</span> : <span className="text-ink-soft">Not required</span>);

const codeColumns: Column<MunicipalityRow>[] = [
  { key: "muni", header: "Municipality", primary: true, cell: (m) => m.name },
  { key: "edition", header: "Code edition", mobile: "hidden", className: "hidden lg:table-cell", cell: (m) => m.codeEdition },
  {
    key: "permit",
    header: "Re-roof permit",
    cell: (m) =>
      m.permit.required ? (
        `Required · ${formatMoney(m.permit.feeCents, { cents: false })} · ${m.permit.turnaroundDays} ${m.permit.turnaroundDays === 1 ? "day" : "days"}`
      ) : (
        <span className="text-ink-soft">Not required · job notice only</span>
      ),
  },
  { key: "mid", header: "Mid-roof", mobile: "hidden", cell: (m) => yesNo(m.inspections.find((i) => i.type === "mid-roof")?.required ?? false) },
  { key: "final", header: "Final", mobile: "hidden", cell: (m) => yesNo(m.inspections.find((i) => i.type === "final")?.required ?? false) },
  { key: "ladder", header: "Ladder", mobile: "hidden", cell: (m) => yesNo(m.inspections.find((i) => i.type === "ladder")?.required ?? false) },
];

/** Licensing landing content. Filters by ?status=; render inside <Suspense>. */
export function LicensingOverview() {
  const params = useSearchParams();
  const raw = params.get("status");
  const filter = isStatus(raw) ? raw : null;

  const munis = useQuery(getMunicipalities, []);
  const rows = munis.map((m) => ({ ...m, status: licenseStatus(m.license) }));
  const counts = Object.fromEntries(STATUSES.map((s) => [s, rows.filter((r) => r.status === s).length])) as Record<Status, number>;
  const shown = filter ? rows.filter((r) => r.status === filter) : rows;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {STATUSES.map((s) => (
          <StatTile
            key={s}
            label={TILE_LABEL[s]}
            value={counts[s]}
            hint={TILE_HINT[s]}
            href={filter === s ? "/licensing/#licenses" : `/licensing/?status=${s}#licenses`}
            className={cn(filter === s && "border-wine")}
          />
        ))}
      </div>

      <Card
        id="licenses"
        padding="none"
        title="Licenses by municipality"
        className="scroll-mt-20"
        action={
          filter ? (
            <span className="text-sm text-ink-soft">
              Showing {LICENSE_STATUS_LABELS[filter].toLowerCase()} ({shown.length}).{" "}
              <Link href="/licensing/#licenses" className="font-medium text-wine hover:underline">
                Show all
              </Link>
            </span>
          ) : (
            <span className="text-sm text-ink-soft">{rows.length} municipalities</span>
          )
        }
      >
        <DataTable
          caption="Licenses by municipality"
          columns={licenseColumns}
          rows={shown}
          rowKey={(m) => m.id}
          rowHref={(m) => `/licensing/${m.id}/`}
          empty="No licenses with this status."
        />
      </Card>

      <Card padding="none" title="Codes & permits" action={<span className="text-sm text-ink-soft">Select a municipality for the full process</span>}>
        <DataTable caption="Codes and permits by municipality" columns={codeColumns} rows={munis} rowKey={(m) => m.id} rowHref={(m) => `/licensing/${m.id}/`} />
      </Card>
    </div>
  );
}
