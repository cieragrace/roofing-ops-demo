"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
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
  const navRef = useRef<HTMLElement>(null);
  const [fade, setFade] = useState<{ left: boolean; right: boolean }>({ left: false, right: false });

  const measure = useCallback(() => {
    const el = navRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setFade((f) => (f.left === left && f.right === right ? f : { left, right }));
  }, []);

  // Bring the current tab into view when the strip scrolls, then measure the edges.
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const current = el.querySelector<HTMLElement>('[aria-current="page"]');
    if (current && el.scrollWidth > el.clientWidth) {
      el.scrollLeft = Math.max(0, current.offsetLeft - (el.clientWidth - current.offsetWidth) / 2);
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [pathname, measure]);

  // A soft edge only where more tabs hide.
  const mask = fade.left && fade.right ? "[mask-image:linear-gradient(to_right,transparent,black_2rem,black_calc(100%-2rem),transparent)]" : fade.right ? "[mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)]" : fade.left ? "[mask-image:linear-gradient(to_right,transparent,black_2rem)]" : "";

  return (
    <nav ref={navRef} onScroll={measure} aria-label="Reports" className={cn("no-print -mt-2 mb-6 overflow-x-auto border-b border-blush-deep", mask)}>
      <ul className="flex gap-5 whitespace-nowrap sm:gap-7">
        {REPORTS.map((r) => {
          const current = pathname.startsWith(r.href.slice(0, -1));
          return (
            <li key={r.href}>
              <Link
                href={r.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 text-sm",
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
