import { cn } from "@/lib/cn";
import type { LicenseStatus as Status } from "@/lib/selectors";

const STATUS: Record<Status, { label: string; dot: string; text: string }> = {
  active: { label: "Active", dot: "bg-sage", text: "text-sage" },
  expiring: { label: "Expiring soon", dot: "bg-gold", text: "text-gold-deep" },
  expired: { label: "Expired", dot: "bg-wine", text: "text-wine" },
};

/** Subtle status: a small dot and text, no pill, no glow. */
export function LicenseStatus({ status }: { status: Status }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium", s.text)}>
      <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

export const LICENSE_STATUS_LABELS: Record<Status, string> = {
  active: STATUS.active.label,
  expiring: STATUS.expiring.label,
  expired: STATUS.expired.label,
};
