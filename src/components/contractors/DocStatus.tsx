import { cn } from "@/lib/cn";
import type { ContractorDocRow } from "@/lib/db/queries";
import type { DocStatus as Status } from "@/lib/selectors";

const STATUS: Record<Status, { label: string; dot: string; text: string }> = {
  current: { label: "On file", dot: "bg-sage", text: "text-sage" },
  expiring: { label: "Expiring soon", dot: "bg-gold", text: "text-gold-deep" },
  expired: { label: "Expired", dot: "bg-wine", text: "text-wine" },
  missing: { label: "Missing", dot: "bg-wine", text: "text-wine" },
};

/** Subtle status, same look as the licensing page: a small dot and text, no pill. */
export function DocStatus({ status }: { status: Status }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium", s.text)}>
      <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "in 12 days", "20 days ago", "today". */
export function relativeDays(days: number): string {
  if (days === 0) return "today";
  return days > 0 ? `in ${plural(days, "day", "days")}` : `${plural(-days, "day", "days")} ago`;
}

const SHORT: Record<ContractorDocRow["docType"], string> = {
  w9: "W-9",
  coi: "COI",
  workers_comp: "Workers' comp",
  agreement: "Agreement",
  license: "License",
};

/** One short phrase per problem: "COI expires in 12 days", "W-9 missing". */
export function issuePhrase(d: Pick<ContractorDocRow, "docType" | "status" | "daysLeft">): string {
  const name = SHORT[d.docType];
  if (d.status === "missing") return `${name} missing`;
  const left = d.daysLeft ?? 0;
  return d.status === "expired" ? `${name} expired ${relativeDays(left)}` : `${name} expires ${relativeDays(left)}`;
}

/** Worst problem first: expired and missing before expiring. */
export function severity(status: Status): number {
  return status === "current" ? 0 : status === "expiring" ? 1 : 2;
}
