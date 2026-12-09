"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export const REPORTS = [
  { href: "/reports/production/", label: "Production by month", short: "Production" },
  { href: "/reports/pm-performance/", label: "PM performance", short: "By PM" },
  { href: "/reports/contractor-payouts/", label: "Contractor payouts", short: "Payouts" },
  { href: "/reports/permit-audit/", label: "Permit audit", short: "Permit audit" },
  { href: "/reports/contractor-compliance/", label: "Contractor compliance", short: "Compliance" },
] as const;

/** Switches between reports. Current report is bold wine with an underline; no pill. */
export function ReportNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Reports" className="no-print -mt-2 mb-6 overflow-x-auto border-b border-blush-deep">
      <ul className="flex gap-5 whitespace-nowrap sm:gap-7">
        {REPORTS.map((r) => {
          const current = pathname.startsWith(r.href.slice(0, -1));
          return (
            <li key={r.href}>
              <Link
                href={r.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex min-h-11 items-center border-b-2 text-sm",
                  current ? "border-wine font-semibold text-wine" : "border-transparent text-ink-soft hover:text-wine",
                )}
              >
                {r.short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
