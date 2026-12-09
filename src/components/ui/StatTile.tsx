import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface StatTileProps {
  /** Small caps label above the value. */
  label: string;
  /** The big number or amount. */
  value: ReactNode;
  /** One short line under the value. */
  hint?: ReactNode;
  /** Required: every stat drills into its list. */
  href: string;
  /** light: cream card on the blush page. tint: blush tile inside a cream panel. */
  tone?: "light" | "tint";
  /** Extra content under the hint (for example a split bar). Must not contain links. */
  children?: ReactNode;
  className?: string;
}

/** A clickable stat. The whole tile is one link. */
export function StatTile({ label, value, hint, href, tone = "light", children, className }: StatTileProps) {
  const tint = tone === "tint";
  return (
    <Link
      href={href}
      className={cn(
        "group block rounded-xl border p-4 transition-colors sm:p-5",
        tint
          ? "border-chart-line bg-blush hover:border-rose"
          : "border-blush-deep bg-cream shadow-card hover:border-rose",
        className,
      )}
    >
      <p className={cn("text-[0.68rem] font-medium uppercase tracking-[0.18em]", "text-gold-deep")}>
        {label}
      </p>
      <p className={cn("tabular mt-1.5 font-serif text-[2rem] font-semibold leading-none sm:text-4xl", "text-wine")}>
        {value}
      </p>
      {hint && <p className={cn("mt-2 text-sm", tint ? "text-chart-ink" : "text-ink-soft")}>{hint}</p>}
      {children}
    </Link>
  );
}
