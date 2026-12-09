import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone = "gold" | "wine" | "solid" | "sage" | "rose" | "neutral";

// Flat tints only: no glow, no ring.
const TONES: Record<BadgeTone, string> = {
  gold: "bg-champagne text-gold-deep",
  wine: "bg-rose-soft text-wine",
  solid: "bg-wine text-cream",
  sage: "bg-sage-soft text-sage",
  rose: "bg-rose-soft text-wine-dark",
  neutral: "bg-blush-deep/70 text-ink-soft",
};

export function Badge({ tone = "neutral", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium", TONES[tone], className)}>
      {children}
    </span>
  );
}

export type Status =
  | "paid"
  | "due"
  | "overdue"
  | "active"
  | "expiring"
  | "expired"
  | "pass"
  | "fail"
  | "ok"
  | "low"
  | "replace"
  | "repair"
  | "inactive";

const STATUS: Record<Status, { tone: BadgeTone; label: string }> = {
  paid: { tone: "sage", label: "Paid" },
  due: { tone: "wine", label: "Due" },
  overdue: { tone: "solid", label: "Overdue" },
  active: { tone: "sage", label: "Active" },
  expiring: { tone: "gold", label: "Expiring soon" },
  expired: { tone: "solid", label: "Expired" },
  pass: { tone: "sage", label: "Pass" },
  fail: { tone: "solid", label: "Fail" },
  ok: { tone: "sage", label: "In stock" },
  low: { tone: "solid", label: "Low stock" },
  replace: { tone: "rose", label: "Replacement" },
  repair: { tone: "gold", label: "Repair" },
  inactive: { tone: "neutral", label: "Inactive" },
};

/** Badge for a known status. Pass `label` to override the default text. */
export function StatusBadge({ status, label, className }: { status: Status; label?: string; className?: string }) {
  const s = STATUS[status];
  return (
    <Badge tone={s.tone} className={className}>
      {label ?? s.label}
    </Badge>
  );
}
